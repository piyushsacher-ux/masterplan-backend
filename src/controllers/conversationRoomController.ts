import userModel from '../models/userModel';
import blockModel from '../models/blockModel';
import dbService from '../services/databaseService';
import socketConnection from '../services/socketService';
import { convertIdToMongooseId } from '../utils/commonFunctions';
import conversationRoomModel from '../models/conversationRoomModel';
import { createErrorResponse, createSuccessResponse } from '../commons/responseHelpers';
import { CHAT_TYPE, ERROR_TYPES, RESPONSE_MESSAGES, SOCKET_ROOM_USER_STATUS, USER_VALIDATION_CHECK_WITH_ROLE } from '../commons/constants';
import { USER_BASIC_PROJECTION } from '../utils/utils';

/**
 * Create room
 * @param payload
 * @returns
 */
export const createRoom = async (payload: any, callback: any) => {
	if (!payload.members?.some((member: any) => member.toString() === payload.user._id.toString())) {
		return callback(createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_MUST_BE_A_MEMBER_OF_ROOM, ERROR_TYPES.BAD_REQUEST));
	}

	const members = await dbService.find(userModel, { _id: { $in: payload.members, $ne: payload.user._id }, ...USER_VALIDATION_CHECK_WITH_ROLE }, USER_BASIC_PROJECTION);

	if (members.length !== payload.members.length - 1) {
		return callback(createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USERS_MUST_BE_UNIQUE_AND_PRESENT, ERROR_TYPES.DATA_NOT_FOUND));
	}

	const isUserBlocked = await dbService.findOne(blockModel, {
		$or: [
			{
				$and: [ { by: payload.user._id }, { to: { $in: payload.members } } ]
			},
			{
				$and: [ { to: payload.user._id }, { by: { $in: payload.members } } ]
			}
		],
		isDeleted: { $ne: true }
	});

	if (isUserBlocked) {
		return callback(createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.YOU_CAN_NOT_CREATE_ROOM_WITH_BLOCKED_USER, ERROR_TYPES.BAD_REQUEST));
	}

	const dataToSend: any = { groupName: payload.groupName, type: payload.type, members, groupImage: payload.groupImage };
	const criteria: any = { 'members.userId': { $all: payload.members }, isDeleted: { $ne: true }, type: payload.type };
	const dataToSave = { createdBy: payload.user._id, updateBy: payload.user._id, ...payload };

	if (payload.type === CHAT_TYPE.GROUP) {
		criteria.groupName = payload.groupName;
	}

	dataToSave.members = payload.members.map((userId: any) => ({ userId, unreadCount: 0, status: SOCKET_ROOM_USER_STATUS.ACTIVE }));

	const roomData = await dbService.findOne(conversationRoomModel, criteria);

	if (roomData) {
		dataToSend._id = roomData._id;
		return callback(createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.ROOM_CREATED_SUCCESSFULLY, dataToSend));
	}

	const room = await dbService.create(conversationRoomModel, dataToSave);

	dataToSend._id = room._id;
	payload.members.forEach((member: any) => {
		socketConnection.joinRoom(room._id, member);
	});

	return callback(createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.ROOM_CREATED_SUCCESSFULLY, dataToSend));
};

/**
 * Function to update room
 * @param {*} payload
 * @returns
 */
export const updateRoom = async (payload: any, callback: any) => {
	const isRoomExist = await dbService.findOne(conversationRoomModel, {
		_id: payload.roomId,
		type: CHAT_TYPE.GROUP,
		isDeleted: { $ne: true },
		members: {
			$elemMatch: { userId: payload.user._id, status: SOCKET_ROOM_USER_STATUS.ACTIVE }
		}
	});

	if (!isRoomExist) {
		return callback(createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.ROOM_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND));
	}

	const dataToSave = { ...payload };

	if (payload.members?.length) {
		if (!payload.members?.some((member: any) => member.toString() === payload.user._id.toString())) {
			return callback(createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_MUST_BE_A_MEMBER_OF_ROOM, ERROR_TYPES.BAD_REQUEST));
		}

		const members = await dbService.find(userModel, { _id: { $in: payload.members, $ne: payload.user._id }, ...USER_VALIDATION_CHECK_WITH_ROLE }, USER_BASIC_PROJECTION);

		if (members.length !== payload.members.length - 1) {
			return callback(createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USERS_MUST_BE_UNIQUE_AND_PRESENT, ERROR_TYPES.DATA_NOT_FOUND));
		}

		const isUserBlocked = await dbService.findOne(blockModel, {
			$or: [
				{
					$and: [ { by: payload.user._id }, { to: { $in: payload.members } } ]
				},
				{
					$and: [ { to: payload.user._id }, { by: { $in: payload.members } } ]
				}
			],
			isDeleted: { $ne: true }
		});

		if (isUserBlocked) {
			return callback(createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.YOU_CAN_NOT_CREATE_ROOM_WITH_BLOCKED_USER, ERROR_TYPES.BAD_REQUEST));
		}

		payload.members = payload.members.map((userId: any) => ({ userId, unreadCount: 0, status: SOCKET_ROOM_USER_STATUS.ACTIVE }));

		const updatedMembers = payload.members.map((newMember: any) => {
			const existingMember = isRoomExist.members.find((member: any) => member.userId.toString() === newMember.userId.toString());

			// If the user exists, use the existing member's data
			if (existingMember) {
				return { ...existingMember, status: SOCKET_ROOM_USER_STATUS.ACTIVE };
			}

			// If the user is not present in isRoomExist.members, add with ACTIVE status and unreadCount 0
			return { userId: newMember.userId, unreadCount: 0, status: SOCKET_ROOM_USER_STATUS.ACTIVE };
		});

		// Update members' statuses based on their presence in the room
		isRoomExist.members.forEach((existingMember: any) => {
			if (!updatedMembers.some((member: any) => member.userId.toString() === existingMember.userId.toString())) {
				// If a member in isRoomExist.members is not in updatedMembers, mark them as LEAVED
				updatedMembers.push({ ...existingMember, status: SOCKET_ROOM_USER_STATUS.LEAVED });
			}
		});

		// Optionally, remove duplicates if needed
		dataToSave.members = updatedMembers.filter((member: any, index: any, self: any) => index === self.findIndex((t: any) => t.userId === member.userId));
	}

	await dbService.findOneAndUpdate(conversationRoomModel, { _id: payload.roomId }, { $set: dataToSave });

	payload.members.forEach((member: any) => {
		socketConnection.joinRoom(payload.roomId, member);
	});

	return callback(createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.ROOM_UPDATED_SUCCESSFULLY));
};

/**
 * Function to delete rooms
 * @param {*} payload
 * @returns
 */
export const deleteRoom = async (payload: any, callback: any) => {
	const roomData = await dbService.findOneAndUpdate(conversationRoomModel, { _id: payload.roomId, isDeleted: { $ne: true }, createdBy: payload.user._id }, { $set: { isDeleted: true } });

	if (!roomData) {
		return callback(createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.ROOM_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND));
	}

	return callback(createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.ROOM_DELETED_SUCCESSFULLY));
};

/**
 * Function to leave rooms
 * @param {*} payload
 * @returns
 */
export const leaveRoom = async (payload: any, callback: any) => {
	const roomData = await dbService.findOne(conversationRoomModel, {
		_id: payload.roomId,
		type: CHAT_TYPE.GROUP,
		isDeleted: { $ne: true },
		members: {
			$elemMatch: { userId: payload.user._id, status: SOCKET_ROOM_USER_STATUS.ACTIVE }
		}
	});

	if (!roomData) {
		return callback(createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.ROOM_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND));
	}

	await dbService.findOneAndUpdate(conversationRoomModel, { members: { $elemMatch: { userId: payload.user._id } }, isDeleted: { $ne: true } }, { $set: { 'members.$.status': SOCKET_ROOM_USER_STATUS.LEAVED } });

	return callback(createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.ROOM_LEAVED_SUCCESSFULLY));
};
/**
 * Function to get room
 * @param {*} payload

 * @returns
 */
export const getRoom = async (payload: any, callback: any) => {
	const matchCriteria: any = {
		isDeleted: { $ne: true },
		members: { $elemMatch: { userId: payload.user._id, status: SOCKET_ROOM_USER_STATUS.ACTIVE } }
	};

	if (payload.roomId) {
		matchCriteria._id = payload.roomId;
	}

	if (payload.searchString) {
		matchCriteria._id = payload.searchString;
	}

	const roomAggregateQuery = [
		{ $match: matchCriteria },
		{
			$lookup: {
				from: 'conversations',
				let: { roomId: '$_id' },
				pipeline: [
					{
						$match: {
							$expr: {
								$and: [ { $eq: [ '$roomId', '$$roomId' ] }, { $not: { $in: [ payload.user._id, { $ifNull: [ '$deletedBy', [] ] } ] } } ]
							}
						}
					},
					{ $sort: { createdAt: -1 } },
					{ $limit: 1 },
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
									$project: USER_BASIC_PROJECTION
								}
							],
							as: 'senderId'
						}
					},
					{ $unwind: { path: '$senderId', preserveNullAndEmptyArrays: true } },
					{
						$project: {
							messageType: '$messageType',
							lastMessageTime: '$createdAt',
							senderName: '$senderId.name',
							senderOnlineStatus: '$senderId.isOnline',
							message: { $ifNull: [ '$message', '$fileName' ] }
						}
					}
				],
				as: 'conversation'
			}
		},
		{ $unwind: { path: '$conversation', preserveNullAndEmptyArrays: true } },
		{
			$lookup: {
				from: 'users',
				let: { members: '$members' },
				pipeline: [
					{
						$addFields: {
							members: {
								$filter: {
									input: '$$members',
									cond: {
										$and: [ { $ne: [ '$$this.userId', payload.user._id ] }, { $eq: [ '$$this.status', SOCKET_ROOM_USER_STATUS.ACTIVE ] } ]
									}
								}
							}
						}
					},
					{
						$match: {
							$expr: {
								$and: [ { $ne: [ '$isDeleted', true ] }, { $in: [ '$_id', '$members.userId' ] } ]
							}
						}
					},
					{
						$lookup: {
							from: 'blocks',
							let: { selfUserId: convertIdToMongooseId(payload.userId), memberUserId: '$_id' },
							pipeline: [
								{
									$match: {
										$expr: {
											$and: [
												{
													$or: [
														{
															$and: [ { $eq: [ '$by', '$$selfUserId' ] }, { $eq: [ '$to', '$$memberUserId' ] } ]
														},
														{
															$and: [ { $eq: [ '$to', '$$selfUserId' ] }, { $eq: [ '$selfUserId', '$$memberUserId' ] } ]
														}
													]
												},
												{ $ne: [ '$isDeleted', true ] }
											]
										}
									}
								}
							],
							as: 'blockUser'
						}
					},
					{
						$project: USER_BASIC_PROJECTION
					}
				],
				as: 'userList'
			}
		},
		{
			$addFields: {
				userUnreadCount: {
					$filter: {
						input: '$members',
						as: 'member',
						cond: { $eq: [ '$$member.userId', payload.user._id ] }
					}
				}
			}
		},
		{ $unwind: { path: '$userUnreadCount', preserveNullAndEmptyArrays: true } },
		{
			$project: {
				members: '$userList',
				groupName: 1,
				groupImage: 1,
				type: 1,
				lastMessage: '$conversation.message',
				messageType: '$conversation.messageType',
				unreadCount: '$userUnreadCount.unreadCount',
				senderLastName: '$conversation.senderLastName',
				lastMessageTime: '$conversation.lastMessageTime',
				senderFirstName: '$conversation.senderFirstName',
				senderProfileUrl: '$conversation.senderProfileUrl',
				senderOnlineStatus: '$conversation.senderOnlineStatus'
			}
		},
		{
			$facet: {
				roomData: [ { $sort: { [payload.sortKey]: payload.sortDirection } }, { $skip: payload.skip }, { $limit: payload.limit } ],
				totalCount: [ { $count: 'total' } ]
			}
		}
	];
	const chatRooms = (await dbService.aggregate(conversationRoomModel, roomAggregateQuery))[0];
	const totalCount = chatRooms.totalCount.length ? chatRooms.totalCount[0].total : 0;

	return callback(createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.ROOM_FETCHED_SUCCESSFULLY, { items: chatRooms.roomData, totalCount }));
};
