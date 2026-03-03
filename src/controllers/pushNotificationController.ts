import moment from 'moment';
import UserModel from '../models/userModel';
import dbService from '../services/databaseService';
import pushNotificationModel from '../models/pushNotificationModel';
import { createErrorResponse, createSuccessResponse } from '../commons/responseHelpers';
import { DAY_FILTER, ERROR_TYPES, NOTIFICATION_STATUS, NOTIFICATION_TRIGGER_STATUS, NOTIFICATION_TYPE, RESPONSE_MESSAGES, USER_VALIDATION_CHECK } from '../commons/constants';
import pushNotificationStatsModel from '../models/pushNotificationStatsModel';

/**
 * Creates a new push notification
 * @param payload
 * @returns
 */
export const createNotification = async (payload: any) => {
	if ((!payload.startDate && payload.endDate) || (payload.startDate && !payload.endDate)) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.START_DATE_AND_END_DATE_REQUIRED, ERROR_TYPES.BAD_REQUEST);
	}

	if (payload.startDate && payload.startDate) {
		payload.startDate = moment(payload.startDate).startOf('day').toDate();
		payload.endDate = moment(payload.endDate).endOf('day').toDate();
	}

	if (payload.endDate) {
		payload.endDate = new Date(payload.endDate);
	}

	if (payload.type === NOTIFICATION_TYPE.ONE_TIME) {
		const [ hours, minutes ] = payload.date.time.split(':').map(Number);
		const dateTime = new Date(payload.date.year, payload.date.month, payload.date.date, hours, minutes, 0);

		if (dateTime <= new Date()) {
			return createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATE_SHOULD_GREATER_THAN_CURRENT, ERROR_TYPES.BAD_REQUEST);
		}
	}

	const isUserIdExists = await dbService.find(UserModel, { _id: { $in: payload.userIds }, ...USER_VALIDATION_CHECK });
	if (isUserIdExists?.length !== payload?.userIds?.length) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}

	await dbService.create(pushNotificationModel, payload);

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.NOTIFICATION_CREATED_SUCCESSFULLY);
};

/**
 * Updates a push notification
 * @param payload
 * @returns
 */
export const updateNotification = async (payload: any) => {
	const { notificationId } = payload;

	if (payload.type === NOTIFICATION_TYPE.ONE_TIME) {
		const [ hours, minutes ] = payload.date.time.split(':').map(Number);
		const dateTime = new Date(payload.date.year, payload.date.month, payload.date.date, hours, minutes, 0);

		if (dateTime <= new Date()) {
			return createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATE_SHOULD_GREATER_THAN_CURRENT, ERROR_TYPES.BAD_REQUEST);
		}
	}

	const notification = await dbService.findOne(pushNotificationModel, { _id: notificationId, isDeleted: { $ne: true } });
	if (!notification) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.NOTIFICATION_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}

	const isUserIdExists = await dbService.find(UserModel, { _id: { $in: payload.userIds }, ...USER_VALIDATION_CHECK });
	if (isUserIdExists.length !== payload.userIds.length) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}

	if ((!payload.startDate && payload.endDate) || (payload.startDate && !payload.endDate)) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.START_DATE_AND_END_DATE_REQUIRED, ERROR_TYPES.BAD_REQUEST);
	}

	if (payload.startDate && payload.startDate) {
		payload.startDate = moment(payload.startDate).startOf('day').toDate();
		payload.endDate = moment(payload.endDate).endOf('day').toDate();
	}

	await dbService.findOneAndUpdate(pushNotificationModel, { _id: notificationId }, { $set: { status: NOTIFICATION_STATUS.INACTIVE } });
	await dbService.create(pushNotificationModel, { ...payload, referenceNotificationId: notificationId });

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.NOTIFICATION_UPDATED_SUCCESSFULLY);
};

/**
 * Duplicates a push notification
 * @param payload
 * @returns
 */
export const duplicateNotification = async (payload: any) => {
	const { notificationId } = payload;

	if (payload.type === NOTIFICATION_TYPE.ONE_TIME) {
		const [ hours, minutes ] = payload.date.time.split(':').map(Number);
		const dateTime = new Date(payload.date.year, payload.date.month, payload.date.date, hours, minutes, 0);

		if (dateTime <= new Date()) {
			return createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATE_SHOULD_GREATER_THAN_CURRENT, ERROR_TYPES.BAD_REQUEST);
		}
	}

	const notification = await dbService.findOne(pushNotificationModel, { _id: notificationId, isDeleted: { $ne: true } });
	if (!notification) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.NOTIFICATION_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}

	const isUserIdExists = await dbService.find(UserModel, { _id: { $in: payload.userIds }, ...USER_VALIDATION_CHECK });
	if (isUserIdExists.length !== payload.userIds.length) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}

	if ((!payload.startDate && payload.endDate) || (payload.startDate && !payload.endDate)) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.START_DATE_AND_END_DATE_REQUIRED, ERROR_TYPES.BAD_REQUEST);
	}

	if (payload.startDate && payload.startDate) {
		payload.startDate = moment(payload.startDate).startOf('day').toDate();
		payload.endDate = moment(payload.endDate).endOf('day').toDate();
	}

	await dbService.create(pushNotificationModel, { ...payload, referenceNotificationId: notificationId });

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.NOTIFICATION_UPDATED_SUCCESSFULLY);
};

/**
 * Gets list of notifications for a user
 * @param payload
 * @returns
 */
export const getNotifications = async (payload: any) => {
	let dateFilter: any = {};

	if (payload.dayFilter && payload.dayFilter !== DAY_FILTER.ALL_TIME) {
		let daysToDeduct = 0;

		switch (payload.dayFilter) {
		case DAY_FILTER.LAST_7_DAYS:
			daysToDeduct = 7;
			break;
		case DAY_FILTER.LAST_30_DAYS:
			daysToDeduct = 30;
			break;
		case DAY_FILTER.LAST_90_DAYS:
			daysToDeduct = 90;
			break;
		}

		dateFilter = { createdAt: { $gte: moment().subtract(daysToDeduct, 'days').toDate() } };
	}

	const searchCriteria: any = {};

	if (payload.searchString) {
		const searchQuery = { $regex: payload.searchString, $options: 'i' };
		searchCriteria.$or = [ { title: searchQuery }, { body: searchQuery } ];
	}

	if (payload.notificationId) {
		searchCriteria.notificationId = payload.notificationId;
	}

	const notificationAggregateQuery: any = [
		{ $match: { isDeleted: { $ne: true }, ...dateFilter, ...searchCriteria } },
		{
			$lookup: {
				from: 'users',
				let: { userIds: '$userIds' },
				pipeline: [
					{ $match: { ...USER_VALIDATION_CHECK, $expr: { $in: [ '$_id', '$$userIds' ] } } },
					{
						$project: {
							name: 1,
							email: 1,
							profilePicture: { $cond: { if: { $ne: [ '$profilePicture', null ] }, then: '$profilePicture', else: '' } }
						}
					}
				],
				as: 'userIds'
			}
		},
		{
			$lookup: {
				from: 'pushNotificationStats',
				localField: '_id',
				foreignField: 'notificationId',
				as: 'stats'
			}
		},
		{
			$addFields: {
				successCount: { $sum: '$stats.successCount' },
				failureCount: { $sum: '$stats.failureCount' }
			}
		},
		{ $sort: { [payload.sortKey]: payload.sortOrder } },
		{
			$facet: {
				notifications: [
					{ $skip: payload.skip },
					{ $limit: payload.limit },
					{
						$addFields: {
							triggeredStatus: {
								$switch: {
									branches: [
										{
											case: {
												$and: [
													{ $eq: [ '$type', NOTIFICATION_TYPE.ONE_TIME ] }, // Onetime notification,
													{ $eq: [ '$status', NOTIFICATION_STATUS.INACTIVE ] }, // Only consider inactive notifications
													{
														$gt: [
															{
																$dateFromParts: {
																	year: '$date.year',
																	month: { $add: [ '$date.month', 1 ] }, // MongoDB months are 0-indexed
																	day: '$date.date',
																	hour: {
																		$toInt: { $arrayElemAt: [ { $split: [ '$date.time', ':' ] }, 0 ] }
																	},
																	minute: {
																		$toInt: { $arrayElemAt: [ { $split: [ '$date.time', ':' ] }, 1 ] }
																	}
																}
															},
															'$$NOW'
														]
													}
												]
											},
											then: NOTIFICATION_TRIGGER_STATUS.CANCELLED
										},
										{
											case: {
												$and: [ { $ne: [ '$type', NOTIFICATION_TYPE.ONE_TIME ] }, { $eq: [ { $type: '$startDate' }, 'date' ] }, { $eq: [ { $type: '$endDate' }, 'date' ] }, { $gt: [ '$startDate', '$$NOW' ] }, { $gt: [ '$endDate', '$$NOW' ] }, { $eq: [ '$status', NOTIFICATION_STATUS.INACTIVE ] } ]
											},
											then: NOTIFICATION_TRIGGER_STATUS.CANCELLED
										},
										{
											case: {
												$and: [ { $ne: [ '$type', NOTIFICATION_TYPE.ONE_TIME ] }, { $not: '$startDate' } ]
											},
											then: NOTIFICATION_TRIGGER_STATUS.PROGRESS
										},
										{
											case: {
												$and: [ { $ne: [ '$type', NOTIFICATION_TYPE.ONE_TIME ] }, { $eq: [ { $type: '$startDate' }, 'date' ] }, { $eq: [ { $type: '$endDate' }, 'date' ] }, { $lte: [ '$startDate', '$$NOW' ] }, { $lte: [ '$endDate', '$$NOW' ] }, { $gt: [ { $size: '$stats' }, 0 ] } ]
											},
											then: NOTIFICATION_TRIGGER_STATUS.FIRED
										},
										{
											case: {
												$and: [ { $ne: [ '$type', NOTIFICATION_TYPE.ONE_TIME ] }, { $eq: [ { $type: '$startDate' }, 'date' ] }, { $eq: [ { $type: '$endDate' }, 'date' ] }, { $lte: [ '$startDate', '$$NOW' ] }, { $gt: [ '$endDate', '$$NOW' ] } ]
											},
											then: NOTIFICATION_TRIGGER_STATUS.PROGRESS
										},
										{
											case: {
												$and: [ { $ne: [ '$type', NOTIFICATION_TYPE.ONE_TIME ] }, { $eq: [ { $type: '$startDate' }, 'date' ] }, { $eq: [ { $type: '$endDate' }, 'date' ] }, { $gt: [ '$startDate', '$$NOW' ] }, { $gt: [ '$endDate', '$$NOW' ] } ]
											},
											then: NOTIFICATION_TRIGGER_STATUS.UPCOMING
										},
										{
											case: {
												$and: [
													{ $eq: [ '$type', NOTIFICATION_TYPE.ONE_TIME ] }, // Onetime notification
													{
														$gt: [
															{
																$dateFromParts: {
																	year: '$date.year',
																	month: { $add: [ '$date.month', 1 ] }, // MongoDB months are 0-indexed
																	day: '$date.date',
																	hour: {
																		$toInt: { $arrayElemAt: [ { $split: [ '$date.time', ':' ] }, 0 ] }
																	},
																	minute: {
																		$toInt: { $arrayElemAt: [ { $split: [ '$date.time', ':' ] }, 1 ] }
																	}
																}
															},
															'$$NOW'
														]
													}
												]
											},
											then: NOTIFICATION_TRIGGER_STATUS.UPCOMING
										},
										{
											case: {
												$and: [
													{ $eq: [ '$type', NOTIFICATION_TYPE.ONE_TIME ] }, // Onetime notification,
													{ $gt: [ { $size: '$stats' }, 0 ] },
													{
														$lte: [
															{
																$dateFromParts: {
																	year: '$date.year',
																	month: { $add: [ '$date.month', 1 ] }, // MongoDB months are 0-indexed
																	day: '$date.date',
																	hour: {
																		$toInt: { $arrayElemAt: [ { $split: [ '$date.time', ':' ] }, 0 ] }
																	},
																	minute: {
																		$toInt: { $arrayElemAt: [ { $split: [ '$date.time', ':' ] }, 1 ] }
																	}
																}
															},
															'$$NOW'
														]
													}
												]
											},
											then: NOTIFICATION_TRIGGER_STATUS.FIRED
										}
									],
									default: {
										$literal: NOTIFICATION_TRIGGER_STATUS.CANCELLED
									}
								}
							}
						}
					}
				],
				totalCount: [ { $count: 'count' } ]
			}
		}
	];

	const notifications = (await dbService.aggregate(pushNotificationModel, notificationAggregateQuery))[0];

	const totalCount = notifications?.totalCount?.[0]?.count || 0;

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, { items: notifications.notifications, totalCount });
};

/**
 * Gets list of notifications for a user
 * @param payload
 * @returns
 */
export const getNotificationStats = async (payload: any) => {
	const notificationAggregateQuery: any = [
		{ $match: { notificationId: payload.notificationId } },
		{
			$addFields: {
				successCount: { $ifNull: [ '$successCount', 0 ] },
				failureCount: { $ifNull: [ '$failureCount', 0 ] }
			}
		},
		{ $sort: { [payload.sortKey]: payload.sortOrder } },
		{
			$facet: {
				notifications: [ { $skip: payload.skip }, { $limit: payload.limit } ],
				totalCount: [ { $count: 'count' } ]
			}
		}
	];

	const notifications = (await dbService.aggregate(pushNotificationStatsModel, notificationAggregateQuery))[0];

	const totalCount = notifications?.totalCount?.[0]?.count || 0;

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, { items: notifications.notifications, totalCount });
};

/**
 * Deletes a notification (soft delete)
 * @param payload
 * @returns
 */
export const updateNotificationStatus = async (payload: any) => {
	const { notificationId, status } = payload;

	const notification = await dbService.findOne(pushNotificationModel, { _id: notificationId, isDeleted: { $ne: true } });

	if (!notification) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.NOTIFICATION_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}

	if (status) {
		if (notification.type === NOTIFICATION_TYPE.ONE_TIME) {
			const [ hours, minutes ] = notification.date.time.split(':').map(Number);
			const dateTime = new Date(notification.date.year, notification.date.month, notification.date.date, hours, minutes, 0);

			if (dateTime <= new Date()) {
				return createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.NOTIFICATION_DATE_AND_TIME_MUST_BE_SET_IN_THE_FUTURE, ERROR_TYPES.BAD_REQUEST);
			}
		} else {
			if (new Date(notification.endDate) <= new Date()) {
				return createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.NOTIFICATION_DATE_AND_TIME_MUST_BE_SET_IN_THE_FUTURE, ERROR_TYPES.BAD_REQUEST);
			}
		}
	}
	await dbService.findOneAndUpdate(pushNotificationModel, { _id: notificationId, isDeleted: { $ne: true } }, { $set: { status } });

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.NOTIFICATION_UPDATED_SUCCESSFULLY);
};

/**
 * Deletes a notification (soft delete)
 * @param payload
 * @returns
 */
export const deleteNotification = async (payload: any) => {
	const { notificationId } = payload;

	const notification = await dbService.findOneAndUpdate(pushNotificationModel, { _id: notificationId, isDeleted: { $ne: true } }, { $set: { isDeleted: true } });

	if (!notification) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.NOTIFICATION_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.NOTIFICATION_DELETED_SUCCESSFULLY);
};
