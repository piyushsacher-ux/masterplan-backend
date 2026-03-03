import config from '../config';
import dbService from '../services/databaseService';
import { generateCompleteFileUrl, generateCompleteFileUrlAggregate, USER_BASIC_PROJECTION } from '../utils/utils';
import socketConnection from '../services/socketService';
import { SOCKET_EVENTS } from '../commons/socketHelpers';
import conversationModel from '../models/conversationModel';
import { convertIdToMongooseId } from '../utils/commonFunctions';
import conversationRoomModel from '../models/conversationRoomModel';
import { saveMultipleNotification } from '../services/notificationService';
import { createErrorResponse, createSuccessResponse } from '../commons/responseHelpers';
import { ERROR_TYPES, IN_APP_NOTIFICATION_TYPE, NOTIFICATION_CONTENT, RESPONSE_MESSAGES, SOCKET_ROOM_USER_STATUS } from '../commons/constants';

/**
 * Function to save messages.
 * @param {*} payload
 * @returns
 */
export const saveMessage = async (payload: any, callback: any) => {
	const roomData = await dbService.findOne(conversationRoomModel, {
		_id: payload.roomId,
		isDeleted: { $ne: true },
		members: {
			$elemMatch: { userId: payload.user._id, status: SOCKET_ROOM_USER_STATUS.ACTIVE }
		}
	});

	if (!roomData) {
		return callback(createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.ROOM_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND));
	}

	if (payload.replyMessageId) {
		const isConversationExists = await dbService.findOne(conversationModel, {
			_id: payload.replyMessageId,
			deletedBy: { $in: [ convertIdToMongooseId(payload.userId) ] }
		});

		if (!isConversationExists) {
			return callback(createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.CONVERSATION_NOT_EXIST, ERROR_TYPES.DATA_NOT_FOUND));
		}
	}

	const dataToSave = {
		senderId: convertIdToMongooseId(payload.userId),
		seenBy: [ { userId: convertIdToMongooseId(payload.userId), seenAt: new Date() } ],
		...payload
	};

	const message = await dbService.create(conversationModel, dataToSave);

	if (payload.fileUrl) {
		message.fileUrl = generateCompleteFileUrl(payload.fileUrl);
	}

	// incrementing everyone's unread count other than sender and leaved user
	await dbService.findOneAndUpdate(conversationRoomModel, { _id: payload.roomId }, [
		{
			$set: {
				members: {
					$map: {
						input: '$members',
						as: 'member',
						in: {
							$cond: [
								{
									$or: [ { $eq: [ '$$member.userId', convertIdToMongooseId(payload.userId) ] }, { $eq: [ '$$member.status', SOCKET_ROOM_USER_STATUS.LEAVED ] } ]
								},
								{ $mergeObjects: [ '$$member', { unreadCount: 0 } ] },
								{ $mergeObjects: [ '$$member', { unreadCount: { $add: [ '$$member.unreadCount', 1 ] } } ] }
							]
						}
					}
				}
			}
		}
	]);

	payload.senderId = convertIdToMongooseId(payload.userId);
	payload.message = message.message;
	payload.fileUrl = message.fileUrl;
	payload.fileName = message.fileName;
	payload.messageType = message.messageType;
	payload.createdAt = message.createdAt;
	payload.senderName = payload.user.name;
	payload.replyMessageId = message.replyMessageId;
	payload.senderProfilePitcher = payload.user.profilePitcher && generateCompleteFileUrl(payload.user.profilePitcher);
	delete payload.user;
	socketConnection.emitToRoom(SOCKET_EVENTS.NEW_MESSAGE, payload.roomId.toString(), payload.senderId.toString(), payload);

	const roomUsers = roomData.members.filter((member: any) => member?.userId?.toString() !== payload.userId?.toString());
	const replacementArray = [
		{
			base: '{{fromUser}}',
			replacement: payload.senderName
		}
	];
	await saveMultipleNotification({
		users: roomUsers.map((roomUser: any) => roomUser.userId),
		type: IN_APP_NOTIFICATION_TYPE.NEW_MESSAGE,
		senderId: payload.senderId,
		title: NOTIFICATION_CONTENT.NEW_MESSAGE.TITLE,
		body: NOTIFICATION_CONTENT.NEW_MESSAGE.BODY,
		roomId: payload.roomId,
		replacementArray
	});

	// await dbService.create(notificationModel, {
	// 	moduleId: message._id,
	// 	sender: payload.userId,
	// 	receivers: roomUsers.map((roomUser) => roomUser.userId),
	// 	type: NOTIFICATION_TYPE.CHAT,
	// 	message: payload?.user?.languagePreference, RESPONSE_MESSAGES.MESSAGE_NOTIFICATION(socket.user.firstName)
	// });

	return callback(createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.MESSAGE_SENT));
};

/**
 * Function to get group conversation.
 * @param {*} payload
 * @returns
 */
export const getRoomConversation = async (payload: any, callback: any) => {
	const conversationAggregateQuery = [
		{ $match: { roomId: payload.roomId } },
		{
			$lookup: {
				from: 'conversationRooms',
				let: { roomId: '$roomId' },
				pipeline: [
					{
						$match: {
							$expr: { $and: [ { $eq: [ '$_id', '$$roomId' ] }, { $ne: [ '$isDeleted', true ] } ] }
						}
					}
				],
				as: 'conversationRooms'
			}
		},
		{ $unwind: '$conversationRooms' },
		{
			$lookup: {
				from: 'users',
				let: { senderId: '$senderId' },
				pipeline: [
					{
						$match: {
							$expr: {
								$and: [ { $ne: [ '$isDeleted', true ] }, { $eq: [ '$_id', '$$senderId' ] } ]
							}
						}
					},
					{
						$lookup: {
							from: 'blocks',
							let: { selfUserId: convertIdToMongooseId(payload.userId), senderUserId: '$_id' },
							pipeline: [
								{
									$match: {
										$expr: {
											$and: [
												{
													$or: [
														{
															$and: [ { $eq: [ '$by', '$$selfUserId' ] }, { $eq: [ '$to', '$$senderUserId' ] } ]
														},
														{
															$and: [ { $eq: [ '$to', '$$selfUserId' ] }, { $eq: [ '$selfUserId', '$$senderUserId' ] } ]
														}
													]
												}
											]
										}
									}
								}
							],
							as: 'blockUser'
						}
					},
					{
						$project: {
							...USER_BASIC_PROJECTION,
							name: { $cond: [ { $gte: [ { $size: '$blockUser' }, 1 ] }, 'Anonymous', '$name' ] }
						}
					}
				],
				as: 'sender'
			}
		},
		{ $unwind: '$senderId' },
		{ $sort: { createdAt: -1 } },
		{
			$addFields: {
				seenAt: {
					$arrayElemAt: [
						{
							$filter: {
								input: '$seenBy',
								cond: { $eq: [ '$$this.userId', convertIdToMongooseId(payload.userId) ] }
							}
						},
						0
					]
				}
			}
		},
		{
			$facet: {
				conversationData: [
					{
						$group: {
							_id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
							messageData: {
								$push: {
									messageId: '$_id',
									roomId: '$roomId',
									message: '$message',
									fileName: '$fileName',
									createdAt: '$createdAt',
									seenAt: '$seenAt.seenAt',
									sender: '$sender',
									messageType: '$messageType',
									senderLastName: '$senderId.lastName',
									senderFirstName: '$senderId.firstName',
									senderProfileUrl: '$senderId.profileUrl',
									fileUrl: generateCompleteFileUrlAggregate('$fileUrl')
								}
							}
						}
					},
					{ $sort: { [payload.sortKey]: payload.sortDirection } },
					{ $skip: payload.skip },
					{ $limit: payload.limit }
				],
				totalCount: [ { $count: 'total' } ]
			}
		}
	];

	// setting users unread count to zero
	await dbService.findOneAndUpdate(conversationRoomModel, { _id: payload.roomId, 'members.userId': { $in: [ convertIdToMongooseId(payload.userId) ] } }, { $set: { 'members.$.unreadCount': 0 } });

	// setting users message status to seen
	await dbService.updateMany(conversationModel, { roomId: payload.roomId, 'seenBy.userId': { $nin: [ convertIdToMongooseId(payload.userId) ] } }, { $addToSet: { seenBy: { userId: convertIdToMongooseId(payload.userId), seenAt: new Date() } } });

	const conversationList = (await dbService.aggregate(conversationModel, conversationAggregateQuery))[0];
	const totalCount = conversationList.totalCount.length ? conversationList.totalCount[0].total : 0;

	return callback(createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.CONVERSATION_FETCHED_SUCCESSFULLY, { conversationList: conversationList.conversationData, totalCount }));
};

/**
 * Function to update read message functionality
 * @param {*} payload
 * @param {*} callback
 * @returns
 */
export const messageSeen = async (payload: any, callback: any) => {
	const roomData = await dbService.findOne(conversationRoomModel, {
		_id: payload.roomId,
		isDeleted: { $ne: true },
		members: {
			$elemMatch: { userId: convertIdToMongooseId(payload.userId), status: SOCKET_ROOM_USER_STATUS.ACTIVE }
		}
	});

	if (!roomData) {
		return callback(createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.ROOM_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND));
	}

	await dbService.findOneAndUpdate(conversationRoomModel, { _id: payload.roomId, 'members.userId': { $in: [ convertIdToMongooseId(payload.userId) ] } }, { $set: { 'members.$.unreadCount': 0 } });

	// setting users message status to seen
	await dbService.updateMany(conversationModel, { roomId: payload.roomId, 'sendBy.userId': { $nin: [ convertIdToMongooseId(payload.userId) ] } }, { $addToSet: { seenBy: { userId: convertIdToMongooseId(payload.userId), seenAt: new Date() } } });

	return callback(createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.MESSAGE_SEEN));
};

/**
 * Function to delete message functionality
 * @param {*} payload
 * @param {*} callback
 * @returns
 */
export const deleteMessage = async (payload: any, callback: any) => {
	const roomData = await dbService.findOne(conversationRoomModel, {
		_id: payload.roomId,
		isDeleted: { $ne: true },
		members: {
			$elemMatch: { userId: convertIdToMongooseId(payload.userId), status: SOCKET_ROOM_USER_STATUS.ACTIVE }
		}
	});

	if (!roomData) {
		return callback(createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.ROOM_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND));
	}

	// setting users message status to seen
	const deletedMessage = await dbService.findOneAndUpdate(conversationModel, { roomId: payload.roomId, _id: payload.conversationId, deletedBy: { $nin: [ payload.user._id ] } }, { $addToSet: { deletedBy: convertIdToMongooseId(payload.user._id) } });

	if (!deletedMessage) {
		return callback(createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.MESSAGE_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND));
	}

	return callback(createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.MESSAGE_DELETED));
};
