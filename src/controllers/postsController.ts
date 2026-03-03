import { checkAllFilesExistence } from '../services/fileUploadService';
import { createErrorResponse, createSuccessResponse } from '../commons/responseHelpers';
import postModel from '../models/postModel';
import userModel from '../models/userModel';
import likeModel from '../models/likeModel';
import followModel from '../models/followModel';
import dbService from '../services/databaseService';
import { saveMultipleNotification, saveSingleNotification } from '../services/notificationService';
import { ERROR_TYPES, FEED_VISIBILITY, IN_APP_NOTIFICATION_TYPE, NOTIFICATION_CONTENT, POST_TYPE, RESPONSE_MESSAGES, USER_ROLE, USER_VALIDATION_CHECK_WITH_ROLE } from '../commons/constants';
import { generateCompleteFileUrl, generateCompleteFileUrlArrayAggregate, USER_BASIC_PROJECTION } from '../utils/utils';
import moment from 'moment';
import viewModel from '../models/viewModel';

/**
 * Adds a new post to the database.
 * @param payload
 * @returns
 */
export const createUserPost = async (payload: any) => {
	const { caption, hashtags, media, taggedUserIds, visibility, postType, hideComments, hideLikes, hideShares, address, location } = payload;

	if (taggedUserIds?.length) {
		const isUserExist = await dbService.find(userModel, { _id: { $in: taggedUserIds }, ...USER_VALIDATION_CHECK_WITH_ROLE });

		if (isUserExist?.length !== payload.taggedUserIds?.length) {
			throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USERS_MUST_BE_UNIQUE_AND_PRESENT, ERROR_TYPES.BAD_REQUEST);
		}
	}
	const mediaExist = await checkAllFilesExistence(media);
	if (!mediaExist) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.INVALID_FILE_URL, ERROR_TYPES.BAD_REQUEST);
	}

	// Create new post
	const newPost = {
		userId: payload.user._id,
		caption,
		hashtags,
		visibility,
		taggedUserIds,
		media,
		postType,
		hideComments,
		hideLikes,
		hideShares,
		address,
		location
	};

	const createdPost = await dbService.create(postModel, newPost);
	const data = createdPost.toObject();
	// send notification for taged users
	if (taggedUserIds?.length) {
		await saveMultipleNotification({
			user: taggedUserIds,
			type: IN_APP_NOTIFICATION_TYPE.TAGGED_IN_POST,
			senderId: payload.user._id,
			title: NOTIFICATION_CONTENT.TAGGED_IN_POST.TITLE,
			body: NOTIFICATION_CONTENT.TAGGED_IN_POST.BODY,
			replacementArray: [ { base: '{{fromUser}}', replacement: payload.user.name } ],
			postId: payload.postId
		});
	}
	data.media = data.media.map((item: any) => generateCompleteFileUrl(item));
	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.SUCCESS, data);
};

/**
 * Fetches a user post.
 * @param payload
 * @returns
 */
export const getUserPost = async (payload: any) => {
	const { _id, sortKey, sortOrder, search, userId, isLiked, postType, isFollowed, hashTag, address, homeFeed } = payload;

	if (userId && userId.toString() !== payload.user._id.toString()) {
		const relatedUser = await dbService.findOne(userModel, { _id: userId, ...USER_VALIDATION_CHECK_WITH_ROLE });
		if (!relatedUser) {
			throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
		}
		if (relatedUser.privateAccount) {
			const isYouFollowRelatedUser = await dbService.findOne(followModel, { to: userId, by: payload.user._id, requested: false });
			if (!isYouFollowRelatedUser) throw createErrorResponse(payload?.user?.languagePreference || 0, RESPONSE_MESSAGES.USER_PRIVATE_ACCOUNT, ERROR_TYPES.DATA_NOT_FOUND);
		}
	}

	const matchCriteria: any = {
		...(_id ? { _id } : {}),
		...(userId ? { userId } : {}),
		...(address ? { address } : {}),
		...(hashTag ? { hashTags: { $in: [ hashTag ] } } : {}),
		isDeleted: { $ne: true },
		postType,
		...(postType === POST_TYPE.STORY ? { createdAt: { $gte: moment().subtract(24, 'hours').toDate() } } : {}),
		$or: [ { visibility: FEED_VISIBILITY.EVERYONE }, { visibility: FEED_VISIBILITY.FOLLOWERS, 'user.isFollowed': true }, { visibility: FEED_VISIBILITY.PRIVATE, userId: payload.user._id } ]
	};

	if (typeof isFollowed === 'boolean') {
		matchCriteria['user.isFollowed'] = isFollowed;
	}

	const searchQuery = { $regex: payload.search, $options: 'i' };
	// if (search) {
	// 	await dbService.findOneAndUpdate(searchModel, { searchBy: payload.user._id, text: search }, { $set: { searchAt: Date.now() } }, { new: true, upsert: true }); // Log the search query;
	// }
	const pipeline = [
		...(search ? [ { $match: { $or: [ { caption: searchQuery } ] } } ] : []),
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
							from: 'follows',
							localField: '_id',
							foreignField: 'to',
							as: 'followers',
							pipeline: [
								{
									$match: {
										by: payload.user._id,
										requested: false
									}
								}
							]
						}
					},
					{
						$lookup: {
							from: 'blocks',
							let: { userId: '$_id' },
							as: 'blocked',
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
							]
						}
					},
					{
						$addFields: {
							isFollowed: { $ifNull: [ { $gt: [ { $size: '$followers' }, 0 ] }, false ] }
						}
					},
					{
						$match: {
							$expr: {
								$and: [
									{ $eq: [ '$blocked', [] ] },
									{
										$or: [ { $eq: [ '$privateAccount', false ] }, { $eq: [ '$isFollowed', true ] }, { $eq: [ '$_id', payload.user._id ] } ]
									}
								]
							}
						}
					},
					{
						$project: { ...USER_BASIC_PROJECTION, isFollowed: 1 }
					}
				]
			}
		},
		{
			$unwind: '$user'
		},
		{
			$match: matchCriteria
		},
		{
			$sort: { [sortKey]: sortOrder }
		},
		{
			$lookup: {
				from: 'likes',
				localField: '_id',
				foreignField: 'postId',
				as: 'likesData',
				pipeline: [
					{
						$match: {
							userId: payload.user._id,
							commentId: { $exists: false }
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
		...(typeof isLiked === 'boolean'
			? [
				{
					$match: {
						isLiked
					}
				}
			]
			: []),
		...(homeFeed
			? [
				{
					$lookup: {
						from: 'likes',
						let: { postId: '$_id', postUserId: '$userId' },
						as: 'followingLikes',
						pipeline: [
							{
								$match: {
									$expr: {
										$and: [ { $eq: [ '$postId', '$$postId' ] }, { $ne: [ '$userId', '$$postUserId' ] }, { $not: [ '$commentId' ] } ]
									}
								}
							},
							{
								$lookup: {
									from: 'follows',
									localField: 'userId',
									foreignField: 'to',
									as: 'followData',
									pipeline: [
										{
											$match: {
												by: payload.user._id,
												requested: false
											}
										}
									]
								}
							},
							{
								$unwind: {
									path: '$followData'
								}
							},
							{
								$lookup: {
									from: 'users',
									localField: 'userId',
									foreignField: '_id',
									as: 'user',
									pipeline: [ { $match: USER_VALIDATION_CHECK_WITH_ROLE }, { $project: USER_BASIC_PROJECTION } ]
								}
							},
							{
								$unwind: {
									path: '$user'
								}
							}
						]
					}
				},
				{
					$lookup: {
						from: 'comments',
						let: { postId: '$_id', postUserId: '$userId' },
						as: 'followingComments',
						pipeline: [
							{
								$match: {
									$expr: {
										$and: [ { $eq: [ '$postId', '$$postId' ] }, { $ne: [ '$userId', '$$postUserId' ] }, { $ne: [ '$isDeleted', true ] } ]
									}
								}
							},
							{
								$lookup: {
									from: 'follows',
									localField: 'userId',
									foreignField: 'to',
									as: 'followData',
									pipeline: [
										{
											$match: {
												by: payload.user._id,
												requested: false
											}
										}
									]
								}
							},
							{
								$unwind: {
									path: '$followData'
								}
							},
							{
								$lookup: {
									from: 'users',
									localField: 'userId',
									foreignField: '_id',
									as: 'user',
									pipeline: [ { $match: USER_VALIDATION_CHECK_WITH_ROLE }, { $project: USER_BASIC_PROJECTION } ]
								}
							},
							{
								$unwind: {
									path: '$user'
								}
							}
						]
					}
				},
				{
					$addFields: {
						followingLikes: '$followingLikes.user',
						followingComments: '$followingComments.user'
					}
				},
				{
					$match: {
						$or: [ { $and: [ { followingLikes: { $ne: [] } }, { 'user.privateAccount': false } ] }, { $and: [ { followingComments: { $ne: [] } }, { 'user.privateAccount': false } ] }, { 'user.isFollowed': true }, { 'user._id': payload.user._id } ]
					}
				}
			]
			: []),
		{
			$facet: {
				data: [
					{ $skip: payload.skip },
					{ $limit: payload.limit },
					{
						$lookup: {
							from: 'likes',
							localField: '_id',
							foreignField: 'postId',
							as: 'likes',
							pipeline: [
								{
									$match: {
										commentId: { $exists: false }
									}
								},
								{
									$count: 'likesCount'
								}
							]
						}
					},
					{
						$lookup: {
							from: 'comments',
							localField: '_id',
							foreignField: 'postId',
							as: 'comments',
							pipeline: [
								{
									$match: {
										commentId: { $exists: false },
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
						$lookup: {
							from: 'views',
							localField: '_id',
							foreignField: 'postId',
							as: 'sharesData',
							pipeline: [
								{
									$match: {
										isShared: true
									}
								},
								{
									$count: 'shareCount'
								}
							]
						}
					},
					{
						$addFields: {
							likesCount: { $ifNull: [ { $arrayElemAt: [ '$likes.likesCount', 0 ] }, 0 ] },
							commentsCount: { $ifNull: [ { $arrayElemAt: [ '$comments.commentsCount', 0 ] }, 0 ] },
							shareCount: { $ifNull: [ { $arrayElemAt: [ '$sharesData.shareCount', 0 ] }, 0 ] }
						}
					},
					{
						$addFields: {
							media: generateCompleteFileUrlArrayAggregate('media')
						}
					},
					{
						$project: {
							likes: 0,
							comments: 0,
							likesData: 0,
							sharesData: 0
						}
					}
				],

				total: [ { $count: 'total' } ]
			}
		}
	];
	const data = (await dbService.aggregate(postModel, pipeline))[0];
	const totalCount = data.total.length ? data.total[0].total : 0;

	if (_id && !totalCount) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.POST_DOES_NOT_EXIST, ERROR_TYPES.DATA_NOT_FOUND);
	}

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, { items: data.data, totalCount });
};

/**
 * Updates a user post.
 * @param payload
 * @returns
 */
export const updateUserPost = async (payload: any) => {
	const { _id, media, taggedUserIds } = payload;

	if (taggedUserIds?.length) {
		const isUserExist = await dbService.find(userModel, { _id: { $in: taggedUserIds }, ...USER_VALIDATION_CHECK_WITH_ROLE });

		if (isUserExist?.length !== payload.taggedUserIds?.length) {
			throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USERS_MUST_BE_UNIQUE_AND_PRESENT, ERROR_TYPES.BAD_REQUEST);
		}
	}

	if (media?.length) {
		const mediaExist = await checkAllFilesExistence(media);
		if (!mediaExist) {
			throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.INVALID_FILE_URL, ERROR_TYPES.BAD_REQUEST);
		}
	}
	const updatedPost = await dbService.findOneAndUpdate(postModel, { _id, userId: payload.user._id }, payload, { new: true });
	if (!updatedPost) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.POST_DOES_NOT_EXIST, ERROR_TYPES.DATA_NOT_FOUND);
	}
	updatedPost.media = updatedPost.media.map((item: any) => generateCompleteFileUrl(item));

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.SUCCESS, updatedPost);
};

/**
 * Deletes a user post.
 * @param payload
 * @returns
 */
export const deleteUserPost = async (payload: any) => {
	const { _id } = payload;
	const deletedPost = await dbService.findOneAndUpdate(postModel, { _id, userId: payload.user._id, isDeleted: false }, { $set: { isDeleted: true } }, { new: true });
	if (!deletedPost) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.POST_DOES_NOT_EXIST, ERROR_TYPES.DATA_NOT_FOUND);
	}

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.POST_DELETED_SUCCESSFULLY, deletedPost);
};

/**
 * Likes a post.
 * @param payload - Object containing postId, userId, and languagePreference.
 * @returns - Success response with liked status.
 */
export const likePost = async (payload: any) => {
	const isPostExist = await dbService.findOne(postModel, { _id: payload.postId, isDeleted: { $ne: true } });

	if (!isPostExist) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.POST_DOES_NOT_EXIST, ERROR_TYPES.DATA_NOT_FOUND);
	}

	const isAlreadyLiked = await dbService.findOne(likeModel, { postId: payload.postId, userId: payload.user._id, commentId: { $exists: false } });

	if (isAlreadyLiked) {
		// remove like
		await dbService.deleteOne(likeModel, { _id: isAlreadyLiked._id });
		return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.SUCCESS, { liked: false });
	}
	// add like
	await dbService.create(likeModel, {
		userId: payload.user._id,
		postId: payload.postId
	});

	// send notification
	const receiverUser = await dbService.findOne(userModel, { _id: isPostExist.userId, ...USER_VALIDATION_CHECK_WITH_ROLE });
	if (payload.user._id.toString() !== isPostExist.userId.toString() && receiverUser?.role !== USER_ROLE.ADMIN) {
		await saveSingleNotification({
			userId: receiverUser._id,
			type: IN_APP_NOTIFICATION_TYPE.LIKE_POST,
			deviceToken: receiverUser.deviceToken,
			senderId: payload.user._id,
			title: NOTIFICATION_CONTENT.LIKE_POST.TITLE,
			body: NOTIFICATION_CONTENT.LIKE_POST.BODY,
			replacementArray: [ { base: '{{fromUser}}', replacement: payload.user.name } ],
			postId: payload.postId
		});
	}

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.SUCCESS, { liked: true });
};

/**
 * Adds a view to a post.
 * @param payload - Object containing postId, userId, and languagePreference.
 * @returns - Success response with a success message.
 */
export const addView = async (payload: any) => {
	const { postId } = payload;

	const isPostExist = await dbService.findOne(postModel, { _id: postId, isDeleted: { $ne: true } });

	if (!isPostExist) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.POST_DOES_NOT_EXIST, ERROR_TYPES.DATA_NOT_FOUND);
	}

	await dbService.findOneAndUpdate(viewModel, { userId: payload.user._id, postId: payload.postId }, {}, { upsert: true, new: true });

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.SUCCESS);
};

/**
 * Adds a shared view to a post.
 * @param payload - Object containing postId, userId, and languagePreference.
 * @returns - Success response with a success message.
 */
export const addSharedView = async (payload: any) => {
	const { postId } = payload;

	const isPostExist = await dbService.findOne(postModel, { _id: postId, isDeleted: { $ne: true } });

	if (!isPostExist) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.POST_DOES_NOT_EXIST, ERROR_TYPES.DATA_NOT_FOUND);
	}

	await dbService.findOneAndUpdate(viewModel, { userId: payload.user._id, postId: payload.postId }, { isShared: true }, { upsert: true, new: true });

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.SUCCESS);
};

/**
 * Fetches posts by hashtag.
 * @param payload - Object containing search, userId, and languagePreference.
 * @returns - Success response with a list of posts.
 */
export const getPostByHashtag = async (payload: any) => {
	const { search } = payload;
	const matchCriteria: any = {
		isDeleted: { $ne: true },
		postType: POST_TYPE.POST,
		$or: [ { visibility: FEED_VISIBILITY.EVERYONE }, { visibility: FEED_VISIBILITY.FOLLOWERS, 'user.isFollowed': true }, { visibility: FEED_VISIBILITY.PRIVATE, userId: payload.user._id } ]
	};
	const posts = await dbService.aggregate(postModel, [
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
							from: 'follows',
							localField: '_id',
							foreignField: 'to',
							as: 'followers',
							pipeline: [
								{
									$match: {
										by: payload.user._id,
										requested: false
									}
								}
							]
						}
					},
					{
						$lookup: {
							from: 'blocks',
							let: { userId: '$_id' },
							as: 'blocked',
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
							]
						}
					},
					{
						$addFields: {
							isFollowed: { $ifNull: [ { $gt: [ { $size: '$followers' }, 0 ] }, false ] }
						}
					},
					{
						$match: {
							$expr: {
								$and: [
									{ $eq: [ '$blocked', [] ] },
									{
										$or: [ { $eq: [ '$privateAccount', false ] }, { $eq: [ '$isFollowed', true ] }, { $eq: [ '$_id', payload.user._id ] } ]
									}
								]
							}
						}
					}
				]
			}
		},
		{
			$unwind: '$user'
		},
		{
			$match: matchCriteria
		},
		{
			$unwind: {
				path: '$hashtags'
			}
		},
		{
			$group: {
				_id: '$hashtags',
				postCount: { $sum: 1 }
			}
		},
		{
			$addFields: {
				isExactMatch: {
					$eq: [ '$_id', search ]
				}
			}
		},
		{
			$match: {
				_id: {
					$regex: search,
					$options: 'i'
				}
			}
		},
		{
			$sort: {
				isExactMatch: -1, // Exact match first (true = 1)
				postCount: -1 // Then sort by count descending
			}
		},
		{
			$project: {
				hashtags: '$_id',
				_id: 0,
				postCount: 1
			}
		}
	]);
	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.SUCCESS, posts);
};

/**
 * Get posts by address
 * @param payload
 * @returns
 */
export const getPostByAddress = async (payload: any) => {
	const { search } = payload;
	const matchCriteria: any = {
		isDeleted: { $ne: true },
		postType: POST_TYPE.POST,
		$or: [ { visibility: FEED_VISIBILITY.EVERYONE }, { visibility: FEED_VISIBILITY.FOLLOWERS, 'user.isFollowed': true }, { visibility: FEED_VISIBILITY.PRIVATE, userId: payload.user._id } ]
	};
	const posts = await dbService.aggregate(postModel, [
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
							from: 'follows',
							localField: '_id',
							foreignField: 'to',
							as: 'followers',
							pipeline: [
								{
									$match: {
										by: payload.user._id,
										requested: false
									}
								}
							]
						}
					},
					{
						$lookup: {
							from: 'blocks',
							let: { userId: '$_id' },
							as: 'blocked',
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
							]
						}
					},
					{
						$addFields: {
							isFollowed: { $ifNull: [ { $gt: [ { $size: '$followers' }, 0 ] }, false ] }
						}
					},
					{
						$match: {
							$expr: {
								$and: [
									{ $eq: [ '$blocked', [] ] },
									{
										$or: [ { $eq: [ '$privateAccount', false ] }, { $eq: [ '$isFollowed', true ] }, { $eq: [ '$_id', payload.user._id ] } ]
									}
								]
							}
						}
					}
				]
			}
		},
		{
			$unwind: '$user'
		},
		{
			$match: matchCriteria
		},
		{
			$unwind: {
				path: '$address'
			}
		},
		{
			$group: {
				_id: '$address',
				postCount: { $sum: 1 }
			}
		},
		{
			$addFields: {
				isExactMatch: {
					$eq: [ '$_id', search ]
				}
			}
		},
		{
			$match: {
				_id: {
					$regex: search,
					$options: 'i'
				}
			}
		},
		{
			$sort: {
				isExactMatch: -1, // Exact match first (true = 1)
				postCount: -1 // Then sort by count descending
			}
		},
		{
			$project: {
				address: '$_id',
				_id: 0,
				postCount: 1
			}
		}
	]);
	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.SUCCESS, posts);
};
