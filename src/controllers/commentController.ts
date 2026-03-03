import dbService from '../services/databaseService';
import { createErrorResponse, createSuccessResponse } from '../commons/responseHelpers';
import { ERROR_TYPES, IN_APP_NOTIFICATION_TYPE, NOTIFICATION_CONTENT, RESPONSE_MESSAGES, USER_ROLE, USER_STATUS, USER_VALIDATION_CHECK_WITH_ROLE } from '../commons/constants';
import postModel from '../models/postModel';
import userModel from '../models/userModel';
import likeModel from '../models/likeModel';
import { saveMultipleNotification, saveSingleNotification } from '../services/notificationService';
import commentModel from '../models/commentModel';
import { USER_BASIC_PROJECTION } from '../utils/utils';
/**
 * Posts a comment on a post.
 * @param payload - Object containing postId, userId, languagePreference, content, taggedUserIds, and media.
 * @returns - Success response with the created comment object.
 */

export const createComment = async (payload: any) => {
	const isPostExist = await dbService.findOne(postModel, { _id: payload.postId, isDeleted: { $ne: true } });

	if (!isPostExist) {
		throw createErrorResponse(payload?.user?.languagePreference || 0, RESPONSE_MESSAGES.POST_DOES_NOT_EXIST, ERROR_TYPES.DATA_NOT_FOUND);
	}

	let isCommentExist: any;

	if (payload.commentId) {
		isCommentExist = await dbService.findOne(commentModel, { _id: payload.commentId, isDeleted: { $ne: true }, postId: payload.postId });
		if (!isCommentExist) {
			throw createErrorResponse(payload?.user?.languagePreference || 0, RESPONSE_MESSAGES.COMMENT_DOES_NOT_EXIST, ERROR_TYPES.DATA_NOT_FOUND);
		}
	}

	if (payload.taggedUserIds?.length) {
		const isUserExist = await dbService.find(userModel, { _id: { $in: payload.taggedUserIds }, isDeleted: false, role: USER_ROLE.USER, status: USER_STATUS.ACTIVE, registrationInComplete: { $exists: false } });

		if (isUserExist?.length !== payload.taggedUserIds?.length) {
			throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USERS_MUST_BE_UNIQUE_AND_PRESENT, ERROR_TYPES.BAD_REQUEST);
		}
	}

	payload.userId = payload.user._id;

	const comment = await dbService.create(commentModel, payload);

	// send notification on create comment or reply

	const receiverUser = await dbService.findOne(userModel, { _id: isCommentExist ? isCommentExist.userId : isPostExist.userId, ...USER_VALIDATION_CHECK_WITH_ROLE });

	if (receiverUser && receiverUser._id.toString() !== payload.user._id.toString()) {
		await saveSingleNotification({
			userId: receiverUser._id,
			type: isCommentExist ? IN_APP_NOTIFICATION_TYPE.REPLY : IN_APP_NOTIFICATION_TYPE.COMMENT,
			deviceToken: receiverUser.deviceToken,
			senderId: payload.user._id,
			title: isCommentExist ? NOTIFICATION_CONTENT.REPLY.TITLE : NOTIFICATION_CONTENT.COMMENT.TITLE,
			body: isCommentExist ? NOTIFICATION_CONTENT.REPLY.BODY : NOTIFICATION_CONTENT.COMMENT.BODY,
			replacementArray: [ { base: '{{fromUser}}', replacement: payload.user.name } ],
			postId: payload.postId,
			commentId: comment._id
		});
	}

	// send notification for taged users

	if (payload.taggedUserIds?.length) {
		await saveMultipleNotification({
			user: payload.taggedUserIds,
			type: IN_APP_NOTIFICATION_TYPE.TAGGED_IN_COMMENT,
			senderId: payload.user._id,
			title: NOTIFICATION_CONTENT.TAGGED_IN_COMMENT.TITLE,
			body: NOTIFICATION_CONTENT.TAGGED_IN_COMMENT.BODY,
			replacementArray: [ { base: '{{fromUser}}', replacement: payload.user.name } ],
			postId: payload.postId,
			commentId: comment._id
		});
	}

	return createSuccessResponse(payload?.user?.languagePreference || 0, RESPONSE_MESSAGES.SUCCESS, comment);
};

/**
 * Fetches a user post.
 * @param payload
 * @returns
 */
export const listComment = async (payload: any) => {
	const { commentId, postId, userId, _id, sortKey, sortOrder } = payload;

	const matchCriteria: any = {
		postId,
		isDeleted: { $ne: true },
		...(commentId ? { commentId: commentId } : { commentId: { $exists: false } }),
		...(userId ? { userId } : {}),
		...(_id ? { _id } : {})
	};

	const pipeline = [
		{ $match: matchCriteria },
		{
			$lookup: {
				from: 'users',
				localField: 'userId',
				foreignField: '_id',
				as: 'user',
				pipeline: [
					{ $match: { ...USER_VALIDATION_CHECK_WITH_ROLE } },
					{
						$lookup: {
							from: 'blocks',
							let: { userId: '$_id' },
							pipeline: [
								{
									$match: {
										$expr: {
											$or: [
												{
													$and: [ { $eq: [ '$by', '$$userId' ] }, { $eq: [ '$to', payload.user._id ] } ]
												},
												{
													$and: [ { $eq: [ '$to', '$$userId' ] }, { $eq: [ '$by', payload.user._id ] } ]
												}
											]
										}
									}
								}
							],
							as: 'blocked'
						}
					},
					{
						$match: {
							$expr: {
								$and: [ { $eq: [ { $size: '$blocked' }, 0 ] } ]
							}
						}
					},
					{
						$project: USER_BASIC_PROJECTION
					}
				]
			}
		},
		{
			$unwind: '$user'
		},
		{
			$sort: { [sortKey]: sortOrder }
		},
		{
			$facet: {
				commentData: [
					{ $skip: payload.skip },
					{ $limit: payload.limit },
					{
						$lookup: {
							from: 'likes',
							localField: '_id',
							foreignField: 'commentId',
							as: 'likesData',
							pipeline: [
								{
									$match: {
										userId: payload.user._id
									}
								}
							]
						}
					},
					{
						$addFields: {
							isLiked: { $ifNull: [ { $gt: [ { $size: '$likesData' }, 0 ] }, false ] }
						}
					},
					{
						$lookup: {
							from: 'likes',
							localField: '_id',
							foreignField: 'commentId',
							as: 'likes',
							pipeline: [
								{
									$count: 'likesCount'
								}
							]
						}
					},
					{
						$addFields: {
							likesCount: { $ifNull: [ { $arrayElemAt: [ '$likes.likesCount', 0 ] }, 0 ] }
						}
					},
					{
						$lookup: {
							from: 'comments',
							localField: '_id',
							foreignField: 'commentId',
							as: 'comments',
							pipeline: [
								{
									$match: {
										isDeleted: { $ne: true }
									}
								},
								{
									$count: 'commentsCount'
								}
							]
						}
					},
					{
						$addFields: {
							commentsCount: { $ifNull: [ { $arrayElemAt: [ '$comments.commentsCount', 0 ] }, 0 ] }
						}
					},
					{
						$lookup: {
							from: 'users',
							localField: 'taggedUserIds',
							foreignField: '_id',
							as: 'taggedUsers',
							pipeline: [
								{
									$lookup: {
										from: 'scans',
										localField: '_id',
										foreignField: '_id',
										as: 'profile'
									}
								},
								{
									$project: USER_BASIC_PROJECTION
								}
							]
						}
					},
					{
						$project: {
							likeData: 0,
							likes: 0,
							comments: 0,
							likesData: 0
						}
					}
				],
				totalCount: [ { $count: 'total' } ]
			}
		}
	];

	const commentes = (await dbService.aggregate(commentModel, pipeline))[0];

	const totalCount = commentes.totalCount.length ? commentes.totalCount[0].total : 0;

	return createSuccessResponse(payload?.user?.languagePreference || 0, RESPONSE_MESSAGES.COMMENT_FETCHED_SUCCESSFULLY, { items: commentes.commentData, totalCount });
};

/**
 * Updates a comment.
 * @param payload - Object containing _id, userId, and content.
 * @returns - Success response with the updated comment object.
 */
export const updateComment = async (payload: any) => {
	const { _id, taggedUserIds } = payload;

	if (taggedUserIds?.length) {
		const isUserExist = await dbService.find(userModel, { _id: { $in: taggedUserIds }, isDeleted: false, role: USER_ROLE.USER, status: USER_STATUS.ACTIVE, registrationInComplete: { $exists: false } });

		if (isUserExist?.length !== taggedUserIds?.length) {
			throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USERS_MUST_BE_UNIQUE_AND_PRESENT, ERROR_TYPES.BAD_REQUEST);
		}
	}

	const updatedComment = await dbService.findOneAndUpdate(commentModel, { _id, userId: payload.user._id, isDeleted: { $ne: true } }, { $set: payload }, { new: true });

	if (!updatedComment) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.COMMENT_DOES_NOT_EXIST, ERROR_TYPES.DATA_NOT_FOUND);
	}

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.COMMENT_UPDATED_SUCCESSFULLY, updatedComment);
};

/**
 * Deletes a user comment.
 * @param payload
 * @returns
 */
export const deleteUserComment = async (payload: any) => {
	const { _id } = payload;

	const deletedComment = await dbService.findOneAndUpdate(commentModel, { _id, userId: payload.user._id, isDeleted: { $ne: true } }, { $set: { isDeleted: true } }, { new: true });

	if (!deletedComment) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.COMMENT_DOES_NOT_EXIST, ERROR_TYPES.DATA_NOT_FOUND);
	}

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.POST_DELETED_SUCCESSFULLY, deletedComment);
};

/**
 * Likes a comment.
 * @param payload - Object containing postId, userId, and languagePreference.
 * @returns - Success response with liked status.
 */
export const likeComment = async (payload: any) => {
	const isCommentExist = await dbService.findOne(commentModel, { _id: payload.commentId, isDeleted: { $ne: true } });

	if (!isCommentExist) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.COMMENT_DOES_NOT_EXIST, ERROR_TYPES.DATA_NOT_FOUND);
	}

	const isAlreadyLiked = await dbService.findOne(likeModel, { postId: isCommentExist.postId, userId: payload.user._id, commentId: payload.commentId });

	if (isAlreadyLiked) {
		// remove like
		await dbService.deleteOne(likeModel, { _id: isAlreadyLiked._id });
		return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.SUCCESS, { liked: false });
	}
	// add like
	await dbService.create(likeModel, {
		userId: payload.user._id,
		postId: isCommentExist.postId,
		commentId: payload.commentId
	});

	// send notification
	const receiverUser = await dbService.findOne(userModel, { _id: isCommentExist.userId, ...USER_VALIDATION_CHECK_WITH_ROLE });

	if (receiverUser && receiverUser._id.toString() !== payload.user._id.toString()) {
		await saveSingleNotification({
			userId: receiverUser._id,
			type: IN_APP_NOTIFICATION_TYPE.LIKE_COMMENT,
			deviceToken: receiverUser.deviceToken,
			senderId: payload.user._id,
			title: NOTIFICATION_CONTENT.LIKE_COMMENT.TITLE,
			body: NOTIFICATION_CONTENT.LIKE_COMMENT.BODY,
			replacementArray: [ { base: '{{fromUser}}', replacement: payload.user.name } ],
			postId: payload.postId
		});
	}

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.SUCCESS, { liked: true });
};
