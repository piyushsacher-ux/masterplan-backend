import closetModel from '../models/closetModel';
import dbService from '../services/databaseService';
import { createSuccessResponse, createErrorResponse } from '../commons/responseHelpers';
import { RESPONSE_MESSAGES, ERROR_TYPES } from '../commons/constants';
import wardrobeModel from '../models/wardrobeModel';

/**
 * Creates a new closet for a user.
 * @param {*} payload
 * @returns
 */
export const createCloset = async (payload: any) => {
	const { name } = payload;
	// check alread exist closet with same name
	const existingCloset = await dbService.findOne(closetModel, { userId: payload.user._id, name: name, isDeleted: { $ne: true } });
	if (existingCloset) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.CLOSET_ALREADY_EXISTS_WITH_SAME_NAME, ERROR_TYPES.BAD_REQUEST);
	}
	const created = await dbService.create(closetModel, {
		name,
		userId: payload.user._id
	});

	return createSuccessResponse(payload.user.languagePreference, RESPONSE_MESSAGES.SUCCESS, created);
};

/**
 * Retrieves all closets for a user that are not marked as deleted.
 * @param payload - Object containing user details.
 * @returns Success response with list of closets.
 */

export const getClosets = async (payload: any) => {
	const { _id, sortKey, sortOrder, search } = payload;

	const matchCriteria: any = {
		...(_id ? { _id } : {}),
		isDeleted: { $ne: true },
		userId: payload.user._id
	};
	const searchQuery = { $regex: payload.search, $options: 'i' };

	if (search) {
		matchCriteria.$or = [ { name: searchQuery } ];
	}

	const pipeline = [
		{ $match: matchCriteria },
		{ $sort: { [sortKey]: sortOrder } },
		{
			$lookup: {
				from: 'wardrobe',
				localField: '_id',
				foreignField: 'closetId',
				as: 'wardrobes',
				pipeline: [
					{
						$match: {
							isDeleted: { $ne: true }
						}
					},
					{ $sort: { createdAt: -1 } },
					{ $limit: 4 }
				]
			}
		},
		{
			$lookup: {
				from: 'wardrobe',
				localField: '_id',
				foreignField: 'closetId',
				as: 'wardrobeCount',
				pipeline: [
					{
						$match: {
							isDeleted: { $ne: true }
						}
					},
					{ $count: 'wardrobeCount' }
				]
			}
		},
		{
			$addFields: {
				wardrobeCount: { $first: '$wardrobeCount.wardrobeCount' }
			}
		},
		// {
		// 	$match: {
		// 		wardrobeCount: { $gt: 0 }
		// 	}
		// },
		{
			$facet: {
				data: [ { $skip: payload.skip }, { $limit: payload.limit } ],

				total: [ { $count: 'total' } ]
			}
		}
	];

	const data = (await dbService.aggregate(closetModel, pipeline))[0];
	const totalCount = data.total.length ? data.total[0].total : 0;

	const allWardrobes = (
		await dbService.aggregate(wardrobeModel, [
			{
				$match: {
					isDeleted: { $ne: true },
					userId: payload.user._id,
					closetId: { $exists: true }
				}
			},
			{ $sort: { createdAt: -1 } },
			{
				$facet: {
					data: [ { $limit: 4 } ],

					total: [ { $count: 'total' } ]
				}
			}
		])
	)[0];
	const wardrobesTotalCount = allWardrobes.total.length ? allWardrobes.total[0].total : 0;

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, { items: data.data, totalCount, allWardrobes: allWardrobes.data, wardrobesTotalCount });
};

/**
 * Updates a user's closet with the provided name.
 * @param payload - Object containing closet id and name.
 * @returns Success response with updated closet data.
 */
export const updateCloset = async (payload: any) => {
	const { closetId, name } = payload;

	const updated = await dbService.findOneAndUpdate(closetModel, { _id: closetId, userId: payload.user._id, isDeleted: { $ne: true } }, { name }, { new: true });

	if (!updated) {
		throw createErrorResponse(payload.user.languagePreference, RESPONSE_MESSAGES.DATA_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}

	return createSuccessResponse(payload.user.languagePreference, RESPONSE_MESSAGES.SUCCESS, updated);
};

export const deleteCloset = async (payload: any) => {
	const { closetId } = payload;

	const deleted = await dbService.findOneAndUpdate(closetModel, { _id: closetId, userId: payload.user._id, isDeleted: { $ne: true } }, { isDeleted: true }, { new: true });

	if (!deleted) {
		throw createErrorResponse(payload.user.languagePreference, RESPONSE_MESSAGES.DATA_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}
	await dbService.findOneAndUpdate(wardrobeModel, { closetId: closetId, userId: payload.user._id, isDeleted: { $ne: true } }, { isDeleted: true }, { new: true });

	return createSuccessResponse(payload.user.languagePreference, RESPONSE_MESSAGES.POST_DELETED_SUCCESSFULLY, deleted);
};
