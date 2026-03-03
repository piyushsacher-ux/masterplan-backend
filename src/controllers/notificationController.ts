import { ERROR_TYPES, RESPONSE_MESSAGES } from '../commons/constants';
import { createErrorResponse, createSuccessResponse } from '../commons/responseHelpers';
import notificationModel from '../models/notificationModel';
import dbService from '../services/databaseService';

/**
 * Gets list of notifications for a user
 * @param payload - Object containing query parameters.
 * @returns - Success response with list of notifications and total count.
 */
export const getUserNotification = async (payload: any) => {
	const { _id, sortKey, sortOrder, search, type } = payload;

	const matchCriteria: any = {
		isDeleted: false,
		...(_id ? { _id } : {}),
		...(type ? { type } : {}),
		userId: payload.user._id
	};

	if (search) {
		const searchQuery = { $regex: payload.search, $options: 'i' };
		matchCriteria.$or = [ { title: searchQuery }, { body: searchQuery } ];
	}

	const data = (
		await dbService.aggregate(notificationModel, [
			{
				$match: matchCriteria
			},
			{
				$sort: { [sortKey]: sortOrder }
			},
			{
				$facet: {
					data: [ { $skip: payload.skip }, { $limit: payload.limit } ],
					total: [ { $count: 'total' } ]
				}
			}
		])
	)[0];
	const totalCount = data.total.length ? data.total[0].total : 0;
	if (_id && !totalCount) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.NOTIFICATION_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}
	const notificationIds = data.data.map((item: any) => item._id);
	await notificationModel.updateMany({ _id: { $in: notificationIds } }, { $set: { read: true } });
	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, { items: data.data, totalCount });
};
