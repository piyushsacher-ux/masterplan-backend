import { ERROR_TYPES, LANGUAGE, RESPONSE_MESSAGES, USER_VALIDATION_CHECK_WITH_ROLE } from '../commons/constants';
import { createErrorResponse, createSuccessResponse } from '../commons/responseHelpers';
import searchModel from '../models/searchModel';
import userModel from '../models/userModel';
import dbService from '../services/databaseService';
import { USER_BASIC_PROJECTION } from '../utils/utils';

/**
 * Creates a new search entry in the database.
 * @param payload
 * @returns
 */
export const createSearch = async (payload: any) => {
	if (payload.userId) {
		const user = await dbService.findOne(userModel, { _id: payload.userId, ...USER_VALIDATION_CHECK_WITH_ROLE });
		if (!user) {
			throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
		}
	}
	const newSearch = await dbService.findOneAndUpdate(
		searchModel,
		{
			searchBy: payload.user._id,
			...(payload.userId ? { userId: payload.userId } : {}),
			...(payload.text ? { text: payload.text } : {})
		},
		{ $set: { searchAt: new Date() } },
		{ new: true, upsert: true }
	);
	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.SUCCESS, { data: newSearch });
};

/**
 * Marks a search entry as deleted in the database.
 * @param payload - Object containing searchId and userId.
 * @returns - Success response with the updated search object, or throws an error if the search is not found or already deleted.
 */

export const removeSearch = async (payload: any) => {
	const { _id } = payload;
	const search = await dbService.findOneAndUpdate(searchModel, { _id, searchBy: payload.user._id }, { $set: { isDeleted: true } }, { new: true });
	if (!search) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}
	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.SUCCESS);
};

/**
 * Fetches the list of searches from the database.
 * @param payload - Object containing query parameters.
 * @returns - Success response with list of searches and total count.
 */
export const getSearches = async (payload: any) => {
	const searches = await dbService.aggregate(searchModel, [ { $match: { searchBy: payload.user._id, isDeleted: { $ne: true }, text: { $exists: true } } }, { $sort: { searchAt: -1 } }, { $skip: payload.skip }, { $limit: payload.limit } ]);

	const userSearch = await dbService.aggregate(searchModel, [
		{ $match: { searchBy: payload.user._id, isDeleted: { $ne: true }, userId: { $exists: true } } },
		{
			$lookup: {
				from: 'users',
				localField: 'userId',
				foreignField: '_id',
				as: 'user',
				pipeline: [ { $match: { isDeleted: { $ne: true } } }, { $project: USER_BASIC_PROJECTION } ]
			}
		},
		{
			$lookup: {
				from: 'blocks',
				as: 'block',
				let: { userId: '$userId' },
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
			$match: { block: { $size: 0 } }
		},
		{ $unwind: { path: '$user' } },
		{ $sort: { searchAt: -1 } },
		{ $skip: payload.skip },
		{ $limit: payload.limit },
		{
			$lookup: {
				from: 'follows',
				as: 'mutualFollowers',
				let: { userId: '$userId' },
				pipeline: [
					{
						$match: {
							$expr: {
								$and: [ { $eq: [ '$by', payload.user._id ] }, { $eq: [ '$requested', false ] } ]
							}
						}
					},
					{
						$lookup: {
							from: 'follows',
							as: 'similarFollow',
							let: { userId: '$$userId', by: '$to' },
							pipeline: [
								{
									$match: {
										$expr: {
											$and: [ { $eq: [ '$to', '$$userId' ] }, { $eq: [ '$requested', false ] }, { $eq: [ '$by', '$$by' ] } ]
										}
									}
								}
							]
						}
					},
					{
						$unwind: { path: '$similarFollow' }
					},
					{
						$lookup: {
							from: 'users',
							localField: 'to',
							foreignField: '_id',
							as: 'similarFollowUserData',
							pipeline: [
								{
									$match: {
										_id: { $ne: payload.user._id },
										...USER_VALIDATION_CHECK_WITH_ROLE
									}
								},
								{
									$project: USER_BASIC_PROJECTION
								}
							]
						}
					},
					{
						$unwind: { path: '$similarFollowUserData' }
					},
					{
						$limit: 5
					}
				]
			}
		},
		{
			$lookup: {
				from: 'follows',
				as: 'mutualFollowerCount',
				let: { userId: '$userId' },
				pipeline: [
					{
						$match: {
							$expr: {
								$and: [ { $eq: [ '$by', payload.user._id ] }, { $eq: [ '$requested', false ] } ]
							}
						}
					},
					{
						$lookup: {
							from: 'follows',
							as: 'similarFollow',
							let: { userId: '$$userId', by: '$to' },
							pipeline: [
								{
									$match: {
										$expr: {
											$and: [ { $eq: [ '$to', '$$userId' ] }, { $eq: [ '$requested', false ] }, { $eq: [ '$by', '$$by' ] } ]
										}
									}
								}
							]
						}
					},
					{
						$unwind: { path: '$similarFollow' }
					},
					{
						$lookup: {
							from: 'users',
							localField: 'to',
							foreignField: '_id',
							as: 'similarFollowUserData',
							pipeline: [
								{
									$match: {
										_id: { $ne: payload.user._id },
										...USER_VALIDATION_CHECK_WITH_ROLE
									}
								},
								{
									$project: USER_BASIC_PROJECTION
								}
							]
						}
					},
					{
						$unwind: { path: '$similarFollowUserData' }
					},
					{
						$count: 'mutualFollowersCount'
					}
				]
			}
		},
		{
			$addFields: {
				mutualFollowers: '$mutualFollowers.similarFollowUserData',
				mutualFollowerCount: { $cond: [ { $gt: [ { $size: '$mutualFollowerCount' }, 0 ] }, { $arrayElemAt: [ '$mutualFollowerCount.mutualFollowersCount', 0 ] }, 0 ] }
			}
		}
	]);
	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.SUCCESS, { searches, userSearch });
};
