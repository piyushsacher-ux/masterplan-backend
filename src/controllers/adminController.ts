import moment from 'moment';

import CONFIG from '../config';
import fitModel from '../models/fitModel';
import userModel from '../models/userModel';
import dbService from '../services/databaseService';
import errorLogsModel from '../models/errorLogsModel';
import measurementModel from '../models/measurementModel';
import { generateCompleteFileUrlAggregate, getZendeskTickets, getZendeskTicketsCount } from '../utils/utils';
import { createErrorResponse, createSuccessResponse } from '../commons/responseHelpers';
import { ERROR_TYPES, GRAPH_DURATION, MEASUREMENT_STAT_TYPE, RESPONSE_MESSAGES, DAY_FILTER, USER_VALIDATION_CHECK, ERROR_LOGS_TYPES } from '../commons/constants';

const formatPayloadForGraph = (payload: any) => {
	payload.toDate = !payload.toDate ? moment() : moment(payload.toDate);

	if (payload.duration === GRAPH_DURATION.HOURLY) {
		payload.format = '%H';
		payload.toDate = payload.toDate.endOf('days').toDate();
		payload.fromDate = !payload.fromDate ? moment().startOf('days').toDate() : moment(payload.fromDate).startOf('days').toDate();
	} else if (payload.duration === GRAPH_DURATION.DAILY) {
		payload.format = '%Y-%m-%d';
		payload.toDate = payload.toDate.endOf('days').toDate();
		payload.fromDate = !payload.fromDate ? moment().startOf('months').toDate() : moment(payload.fromDate).startOf('days').toDate();
	} else if (payload.duration === GRAPH_DURATION.MONTHLY) {
		payload.format = '%Y-%m';
		payload.toDate = payload.toDate.endOf('days').toDate();
		payload.fromDate = !payload.fromDate ? moment().startOf('years').toDate() : moment(payload.fromDate).startOf('days').toDate();
	} else if (payload.duration === GRAPH_DURATION.YEARLY) {
		payload.format = '%Y';
		payload.toDate = payload.toDate.endOf('days').toDate();
		payload.fromDate = !payload.fromDate ? moment().subtract(5, 'years').startOf('years').toDate() : moment(payload.fromDate).startOf('days').toDate();
	}

	return payload;
};

const formatGraphData = (payload: any, dataToFormat: any, keysToAdd: any = {}) => {
	const current = moment(payload.fromDate);
	const end = moment(payload.toDate);

	switch (payload.duration) {
	case GRAPH_DURATION.HOURLY:
		for (let i = 0; i < 24; i++) {
			const hourKey = i < 10 ? `0${i}` : `${i}`;
			if (!dataToFormat.find((doc: any) => doc._id === hourKey)) {
				dataToFormat.push({ _id: hourKey, ...keysToAdd });
			}
		}
		dataToFormat.sort((a: any, b: any) => parseInt(a._id) - parseInt(b._id));
		break;

	case GRAPH_DURATION.DAILY:
		while (current <= end) {
			const dateKey = current.format('YYYY-MM-DD');
			if (!dataToFormat.find((doc: any) => doc._id === dateKey)) {
				dataToFormat.push({ _id: dateKey, ...keysToAdd });
			}
			current.add(1, 'day');
		}
		dataToFormat.sort((a: any, b: any) => a._id.localeCompare(b._id));
		break;

	case GRAPH_DURATION.MONTHLY:
		while (current <= end) {
			const dateKey = current.format('YYYY-MM');
			if (!dataToFormat.find((doc: any) => doc._id === dateKey)) {
				dataToFormat.push({ _id: dateKey, ...keysToAdd });
			}
			current.add(1, 'month');
		}
		dataToFormat.sort((a: any, b: any) => a._id.localeCompare(b._id));
		break;

	case GRAPH_DURATION.YEARLY:
		while (current <= end) {
			const monthKey = current.format('YYYY');
			if (!dataToFormat.find((doc: any) => doc._id === monthKey)) {
				dataToFormat.push({ _id: monthKey, ...keysToAdd });
			}
			current.add(1, 'year');
		}
		dataToFormat.sort((a: any, b: any) => a._id.localeCompare(b._id));
		break;
	}

	return dataToFormat;
};

const getPercentageChange = (current: number, previous: number) => {
	if (!previous) {
		if (!current) {
			return '+0.00%';
		}
		return '+new';
	}

	const change = ((current - previous) * 100) / previous;
	const sign = change < 0 ? '' : '+';
	return `${sign}${change.toFixed(2)}%`;
};

/**
 * Get dashboard stats
 * @param payload
 * @returns
 */
export const getDashboardStats = async (payload: any) => {
	let dateFilter: any = {},
		lastPeriodDateFilter: any = {};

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
		lastPeriodDateFilter = {
			createdAt: {
				$gte: moment()
					.subtract(daysToDeduct * 2, 'days')
					.toDate(),
				$lte: moment().subtract(daysToDeduct, 'days').toDate()
			}
		};
	}

	const userAggregation: any = [
		{
			$facet: {
				totalUsers: [ { $match: { ...dateFilter, ...USER_VALIDATION_CHECK } }, { $count: 'total' } ],
				lastPeriodUser: [ { $match: { ...lastPeriodDateFilter, ...USER_VALIDATION_CHECK } }, { $count: 'total' } ]
			}
		}
	];

	const scanAggregation: any = [
		{
			$facet: {
				totalScan: [ { $match: { ...dateFilter } }, { $count: 'total' } ],
				lastPeriodTotalScan: [ { $match: { ...lastPeriodDateFilter } }, { $count: 'total' } ],
				successScan: [ { $match: { ...dateFilter, status: MEASUREMENT_STAT_TYPE.SUCCESS } }, { $count: 'successScan' } ],
				lastPeriodSuccessScan: [ { $match: { ...lastPeriodDateFilter, status: MEASUREMENT_STAT_TYPE.SUCCESS } }, { $count: 'successScan' } ],
				failedScan: [ { $match: { ...dateFilter, status: MEASUREMENT_STAT_TYPE.FAILED } }, { $count: 'failedScan' } ],
				lastPeriodFailedScan: [ { $match: { ...lastPeriodDateFilter, status: MEASUREMENT_STAT_TYPE.FAILED } }, { $count: 'failedScan' } ]
			}
		}
	];

	const userData = (await dbService.aggregate(userModel, userAggregation))[0];
	const scanData = (await dbService.aggregate(measurementModel, scanAggregation))[0];

	const data: any = {
		totalUsers: userData.totalUsers?.[0]?.total || 0,
		lastPeriodUser: userData.lastPeriodUser?.[0]?.total || 0,
		totalScan: scanData.totalScan?.[0]?.total || 0,
		lastPeriodScan: +(scanData.lastPeriodTotalScan?.[0]?.total || 0).toFixed(2),
		successScan: +(scanData.successScan?.[0]?.successScan || 0).toFixed(2),
		lastPeriodSuccessScan: +(scanData.lastPeriodSuccessScan?.[0]?.successScan || 0).toFixed(2),
		failedScan: +(scanData.failedScan?.[0]?.failedScan || 0).toFixed(2),
		lastPeriodFailedScan: +(scanData.lastPeriodFailedScan?.[0]?.failedScan || 0).toFixed(2)
	};

	data.lastPeriodUser = getPercentageChange(data.totalUsers, data.lastPeriodUser);
	data.lastPeriodScan = getPercentageChange(data.totalScan, data.lastPeriodScan);
	data.lastPeriodSuccessScan = getPercentageChange(data.successScan, data.lastPeriodSuccessScan);
	data.lastPeriodFailedScan = getPercentageChange(data.failedScan, data.lastPeriodFailedScan);

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, data);
};

/**
 * Get scan trends
 * @param payload
 * @returns
 */
export const getScanTrends = async (payload: any) => {
	payload = formatPayloadForGraph(payload);

	const scanAggregation: any = [
		{ $match: { createdAt: { $gte: payload.fromDate, $lt: moment(payload.toDate).endOf('day').toDate() } } },
		{
			$group: {
				_id: { $dateToString: { format: payload.format, date: '$createdAt', timezone: '+05:30' } },
				total: { $sum: 1 },
				success: { $sum: { $cond: { if: { $eq: [ '$status', MEASUREMENT_STAT_TYPE.SUCCESS ] }, then: 1, else: 0 } } }
			}
		}
	];

	let scanData = await dbService.aggregate(measurementModel, scanAggregation);

	scanData = formatGraphData(payload, scanData, { total: 0, success: 0 });

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, scanData);
};

/**
 * Get scan trends
 * @param payload
 * @returns
 */
export const getErrorTrends = async (payload: any) => {
	payload = formatPayloadForGraph(payload);

	const scanAggregation: any = [
		{ $match: { createdAt: { $gte: payload.fromDate, $lt: moment(payload.toDate).endOf('day').toDate() } } },
		{
			$group: {
				_id: { $dateToString: { format: payload.format, date: '$createdAt', timezone: '+05:30' } },
				success: { $sum: { $cond: { if: { $eq: [ '$status', MEASUREMENT_STAT_TYPE.SUCCESS ] }, then: 1, else: 0 } } },
				failure: { $sum: { $cond: { if: { $eq: [ '$status', MEASUREMENT_STAT_TYPE.FAILED ] }, then: 1, else: 0 } } }
			}
		}
	];

	let scanData = await dbService.aggregate(measurementModel, scanAggregation);

	scanData = formatGraphData(payload, scanData, { success: 0, failure: 0 });

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, scanData);
};

/**
 * Get user list
 * @param payload
 * @returns
 */
export const getUserList = async (payload: any) => {
	const { sortKey, sortOrder, searchString } = payload;

	const userValidationCheck: any = { ...USER_VALIDATION_CHECK };
	delete userValidationCheck.status;
	const matchCriteria: any = { ...userValidationCheck };

	if (payload.role) {
		matchCriteria.role = payload.role;
	}

	if (payload.status) {
		matchCriteria.status = payload.status;
	}

	if (payload.userId) {
		matchCriteria._id = payload.userId;
	}

	if (searchString) {
		const searchQuery = { $regex: payload.searchString, $options: 'i' };
		matchCriteria.$or = [ { name: searchQuery }, { email: searchQuery }, { userName: searchQuery }, { description: searchQuery } ];
	}

	const userAggregation: any = [ { $match: matchCriteria }, { $sort: { [sortKey]: sortOrder } } ];

	if (!payload.userId) {
		userAggregation.push(
			{
				$lookup: {
					from: 'measurements',
					let: { id: '$_id' },
					pipeline: [ { $match: { $expr: { $eq: [ '$$id', '$userId' ] } } }, { $count: 'count' } ],
					as: 'scansCount'
				}
			},
			{
				$unwind: { path: '$scansCount', preserveNullAndEmptyArrays: true }
			},
			{
				$lookup: {
					from: 'fitHistory',
					let: { id: '$_id' },
					pipeline: [ { $match: { $expr: { $eq: [ '$$id', '$userId' ] } } }, { $count: 'count' } ],
					as: 'tryOnCount'
				}
			},
			{
				$unwind: { path: '$tryOnCount', preserveNullAndEmptyArrays: true }
			},
			{
				$project: {
					_id: 1,
					name: 1,
					gender: 1,
					role: 1,
					status: 1,
					email: 1,
					userName: 1,
					profilePicture: 1,
					description: 1,
					lastActiveDate: 1,
					userScanCount: { $ifNull: [ '$scansCount.count', 0 ] },
					tryOnCount: { $ifNull: [ '$tryOnCount.count', 0 ] },
					profilePictureUrl: generateCompleteFileUrlAggregate('$profilePicture')
				}
			}
		);
	} else {
		userAggregation.push(
			{
				$lookup: {
					from: 'scans',
					localField: '_id',
					foreignField: 'userId',
					as: 'userScans'
				}
			},
			{
				$unwind: '$userScans'
			},
			{
				$lookup: {
					from: 'measurements',
					let: { id: '$userScans._id' },
					pipeline: [ { $match: { $expr: { $eq: [ '$$id', '$profileId' ] } } }, { $count: 'count' } ],
					as: 'scansCount'
				}
			},
			{
				$unwind: { path: '$scansCount', preserveNullAndEmptyArrays: true }
			},
			{
				$lookup: {
					from: 'fitHistory',
					let: { id: '$userScans._id' },
					pipeline: [ { $match: { $expr: { $eq: [ '$$id', '$profileId' ] } } }, { $count: 'count' } ],
					as: 'generationCount'
				}
			},
			{
				$unwind: { path: '$generationCount', preserveNullAndEmptyArrays: true }
			},
			{
				$project: {
					_id: '$userScans._id',
					name: '$userScans.name',
					gender: '$userScans.gender',
					height: '$userScans.height',
					weight: '$userScans.weight',
					weightUnit: '$userScans.weightUnit',
					lengthUnit: '$userScans.lengthUnit',
					profilePicture: '$userScans.profilePicture',
					userScanCount: { $ifNull: [ '$scansCount.count', 0 ] },
					tryOnCount: { $ifNull: [ '$generationCount.count', 0 ] },
					profilePictureUrl: generateCompleteFileUrlAggregate('$profilePicture')
				}
			}
		);
	}

	userAggregation.push({
		$facet: {
			data: [ ...(payload.isDropdown ? [] : [ { $skip: payload.skip }, { $limit: payload.limit } ]) ],
			total: [ { $count: 'total' } ]
		}
	});

	const data = (await dbService.aggregate(userModel, userAggregation))[0];
	const totalCount = data.total.length ? data.total[0].total : 0;

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, { items: data.data, totalCount });
};

/**
 * Get user scans list
 * @param payload
 * @returns
 */
export const getUserScans = async (payload: any) => {
	const { sortKey, sortOrder, searchString } = payload;

	const matchCriteria: any = {};

	if (payload.profileId) {
		matchCriteria.profileId = payload.profileId;
	}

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

		matchCriteria.createdAt = { $gte: moment().subtract(daysToDeduct, 'days').toDate() };
	}

	const searchCriteria: any = {};

	if (searchString) {
		const searchQuery = { $regex: payload.searchString, $options: 'i' };
		searchCriteria.$or = [ { 'userScans.name': searchQuery }, { 'userScans.email': searchQuery }, { 'userScans.userName': searchQuery } ];
	}

	const userAggregation: any = [
		{ $match: matchCriteria },
		{
			$lookup: {
				from: 'scans',
				localField: 'profileId',
				foreignField: '_id',
				as: 'userScans'
			}
		},
		{ $unwind: '$userScans' },
		{ $match: searchCriteria },
		{
			$project: {
				_id: 1,
				name: '$userScans.name',
				profilePicture: '$userScans.profilePicture',
				profilePictureUrl: generateCompleteFileUrlAggregate('$userScans.profilePicture'),
				type: 1,
				status: 1,
				createdAt: 1,
				retryCount: 1,
				height: 1,
				waist: 1,
				belly: 1,
				chest: 1,
				wrist: 1,
				neck: 1,
				arms: 1,
				thigh: 1,
				shoulder: 1,
				hips: 1,
				ankle: 1,
				fileUsed: 1,
				fileUsedUrl: generateCompleteFileUrlAggregate('$fileUsed'),
				weight: 1,
				weightUnit: 1,
				lengthUnit: 1
			}
		},
		{
			$sort: { [sortKey]: sortOrder }
		},
		{
			$facet: {
				data: [ ...(payload.isDropdown ? [] : [ { $skip: payload.skip }, { $limit: payload.limit } ]) ],
				total: [ { $count: 'total' } ]
			}
		}
	];

	const data = (await dbService.aggregate(measurementModel, userAggregation))[0];
	const totalCount = data.total.length ? data.total[0].total : 0;

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, { items: data.data, totalCount });
};

/**
 * Get user scans list
 * @param payload
 * @returns
 */
export const getUserTryOn = async (payload: any) => {
	const { sortKey, sortOrder, searchString } = payload;

	const matchCriteria: any = {};

	if (payload.profileId) {
		matchCriteria.profileId = payload.profileId;
	}

	if (payload.status) {
		matchCriteria.status = payload.status === 1 ? true : false;
	}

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

		matchCriteria.createdAt = { $gte: moment().subtract(daysToDeduct, 'days').toDate() };
	}

	const searchCriteria: any = {};

	if (searchString) {
		const searchQuery = { $regex: payload.searchString, $options: 'i' };
		searchCriteria.$or = [ { 'userScans.name': searchQuery }, { 'userScans.email': searchQuery }, { 'userScans.userName': searchQuery } ];
	}

	const userAggregation: any = [
		{ $match: matchCriteria },
		{
			$lookup: {
				from: 'scans',
				localField: 'profileId',
				foreignField: '_id',
				as: 'userScans'
			}
		},
		{ $unwind: '$userScans' },
		{ $match: searchCriteria },
		{
			$project: {
				_id: 1,
				name: '$userScans.name',
				profilePicture: '$userScans.profilePicture',
				profilePictureUrl: generateCompleteFileUrlAggregate('$userScans.profilePicture'),
				clothPath: 1,
				clothPathUrl: generateCompleteFileUrlAggregate('$clothPath'),
				userPath: 1,
				userPathUrl: generateCompleteFileUrlAggregate('$userPath'),
				result: 1,
				resultUrl: generateCompleteFileUrlAggregate('$result'),
				modelPrefered: 1,
				output: 1,
				status: 1,
				retryCount: 1,
				errorCode: 1,
				category: 1
			}
		},
		{
			$sort: { [sortKey]: sortOrder }
		},
		{
			$facet: {
				data: [ ...(payload.isDropdown ? [] : [ { $skip: payload.skip }, { $limit: payload.limit } ]) ],
				total: [ { $count: 'total' } ]
			}
		}
	];

	const data = (await dbService.aggregate(fitModel, userAggregation))[0];
	const totalCount = data.total.length ? data.total[0].total : 0;

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, { items: data.data, totalCount });
};

/**
 * Get error logs list
 * @param payload
 * @returns
 */
export const getErrorLogs = async (payload: any) => {
	const { sortKey, sortOrder, searchString } = payload;

	const matchCriteria: any = {};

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

		matchCriteria.createdAt = { $gte: moment().subtract(daysToDeduct, 'days').toDate() };
	}

	const searchCriteria: any = {};

	if (searchString) {
		const searchQuery = { $regex: payload.searchString, $options: 'i' };
		searchCriteria.$or = [ { message: searchQuery }, { stackTrace: searchQuery }, { 'user.name': searchQuery }, { 'user.email': searchQuery } ];
	}

	const userValidationCheck: any = { ...USER_VALIDATION_CHECK };
	delete userValidationCheck.status;

	const userAggregation: any = [
		{ $match: matchCriteria },
		{
			$lookup: {
				from: 'users',
				let: { userId: '$userId' },
				pipeline: [ { $match: { ...userValidationCheck, $expr: { $eq: [ '$_id', '$$userId' ] } } }, { $project: { _id: 1, name: 1, email: 1 } } ],
				as: 'users'
			}
		},
		{ $unwind: { path: '$users', preserveNullAndEmptyArrays: true } },
		{ $match: searchCriteria },
		{
			$project: {
				_id: 1,
				name: '$users.name',
				email: '$users.email',
				stackTrace: 1,
				message: 1,
				createdAt: 1,
				errorType: 1
			}
		},
		{
			$sort: { [sortKey]: sortOrder }
		},
		{
			$facet: {
				data: [ ...(payload.isDropdown ? [] : [ { $skip: payload.skip }, { $limit: payload.limit } ]) ],
				total: [ { $count: 'total' } ]
			}
		}
	];

	const data = (await dbService.aggregate(errorLogsModel, userAggregation))[0];
	const totalCount = data.total.length ? data.total[0].total : 0;

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, { items: data.data, totalCount });
};

/**
 * Function to update user status.
 * @param payload
 * @returns
 */
export const updateUserStatus = async (payload: any) => {
	const { status, userId } = payload;

	const userValidationCheck: any = { ...USER_VALIDATION_CHECK };
	delete userValidationCheck.status;

	const user = await dbService.findOne(userModel, { _id: userId, ...userValidationCheck });
	if (!user) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}

	await dbService.findOneAndUpdate(userModel, { _id: userId }, { status });

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_STATUS_CHANGED);
};

/**
 * Function to delete user status.
 * @param payload
 * @returns
 */
export const deleteUser = async (payload: any) => {
	const { userId } = payload;

	const userValidationCheck: any = { ...USER_VALIDATION_CHECK };
	delete userValidationCheck.status;

	const user = await dbService.findOneAndUpdate(userModel, { _id: userId, ...userValidationCheck }, { isDeleted: true });
	if (!user) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_DELETED_SUCCESSFULLY);
};

/**
 * Function to fetch zendesk tickets.
 * @param payload
 * @returns
 */
export const fetchZendeskTickets = async (payload: any) => {
	try {
		payload.page = payload.skip / payload.limit + 1;
		payload.perPage = payload.limit;

		const response: any = await getZendeskTickets(payload.page, payload.perPage);
		const responseCount: any = await getZendeskTicketsCount();

		const tickets = response.data.tickets;
		const totalCount = responseCount.data.count.value;

		// Format table data
		const formatted = tickets.map((ticket: any) => ({
			id: ticket.id,
			type: ticket.type,
			subject: ticket.subject,
			description: ticket.description,
			status: ticket.status,
			priority: ticket.priority,
			createdAt: ticket.created_at,
			tags: Array.isArray(ticket.tags) ? ticket.tags.join(', ') : ticket.tags
		}));

		// Count by status
		const stats = { new: 0, acknowledged: 0, resolved: 0 };

		tickets.forEach((ticket: any) => {
			if (ticket.status === 'new') stats.new++;
			else if ([ 'open', 'pending' ].includes(ticket.status)) stats.acknowledged++;
			else if ([ 'solved', 'closed' ].includes(ticket.status)) stats.resolved++;
		});

		return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_DELETED_SUCCESSFULLY, { items: formatted, stats, totalCount });
	} catch (error: any) {
		console.log(error);
		await dbService.create(errorLogsModel, { message: error.message, userId: payload.user._id, errorType: ERROR_LOGS_TYPES.SERVER_FAILED, stackTrace: error.stack });
		return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.INTERNAL_SERVER_ERROR);
	}
};

/**
 * Get dashboard stats
 * @param payload
 * @returns
 */
export const getTryOnStats = async (payload: any) => {
	let dateFilter: any = {},
		lastPeriodDateFilter: any = {};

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
		lastPeriodDateFilter = {
			createdAt: {
				$gte: moment()
					.subtract(daysToDeduct * 2, 'days')
					.toDate(),
				$lte: moment().subtract(daysToDeduct, 'days').toDate()
			}
		};
	}

	const scanAggregation: any = [
		{
			$facet: {
				successRate: [
					{ $match: dateFilter },
					{
						$group: {
							_id: null,
							success: {
								$sum: { $cond: [ { $eq: [ '$status', true ] }, 1, 0 ] }
							},
							total: { $sum: 1 }
						}
					},
					{
						$project: {
							successRate: {
								$multiply: [ { $divide: [ '$success', '$total' ] }, 100 ]
							}
						}
					}
				],
				lastPeriodSuccessRate: [
					{ $match: lastPeriodDateFilter },
					{
						$group: {
							_id: null,
							success: {
								$sum: { $cond: [ { $eq: [ '$status', true ] }, 1, 0 ] }
							},
							total: { $sum: 1 }
						}
					},
					{
						$project: {
							successRate: {
								$multiply: [ { $divide: [ '$success', '$total' ] }, 100 ]
							}
						}
					}
				],
				errorRate: [
					{ $match: dateFilter },
					{
						$group: {
							_id: null,
							error: {
								$sum: { $cond: [ { $eq: [ '$status', false ] }, 1, 0 ] }
							},
							total: { $sum: 1 }
						}
					},
					{
						$project: {
							errorRate: {
								$multiply: [ { $divide: [ '$error', '$total' ] }, 100 ]
							}
						}
					}
				],
				lastPeriodErrorRate: [
					{ $match: lastPeriodDateFilter },
					{
						$group: {
							_id: null,
							error: {
								$sum: { $cond: [ { $eq: [ '$status', false ] }, 1, 0 ] }
							},
							total: { $sum: 1 }
						}
					},
					{
						$project: {
							errorRate: {
								$multiply: [ { $divide: [ '$error', '$total' ] }, 100 ]
							}
						}
					}
				],
				averageRetry: [
					{ $match: dateFilter },
					{
						$group: {
							_id: null,
							retrySum: {
								$sum: {
									$cond: [ { $eq: [ '$status', false ] }, { $ifNull: [ '$retryCount', 0 ] }, 0 ]
								}
							},
							total: { $sum: 1 }
						}
					},
					{
						$project: {
							averageRetry: { $divide: [ '$retrySum', '$total' ] }
						}
					}
				],
				lastPeriodAverageRetry: [
					{ $match: lastPeriodDateFilter },
					{
						$group: {
							_id: null,
							retrySum: {
								$sum: {
									$cond: [ { $eq: [ '$status', false ] }, { $ifNull: [ '$retryCount', 0 ] }, 0 ]
								}
							},
							total: { $sum: 1 }
						}
					},
					{
						$project: {
							averageRetry: { $divide: [ '$retrySum', '$total' ] }
						}
					}
				],
				activeUsers: [
					{ $match: dateFilter },
					{
						$group: {
							_id: null,
							userIds: { $addToSet: '$userId' }
						}
					},
					{
						$lookup: {
							from: 'users',
							let: { userIds: '$userIds' },
							pipeline: [ { $match: { $expr: { $in: [ '$_id', '$$userIds' ] }, ...USER_VALIDATION_CHECK } }, { $count: 'total' } ],
							as: 'totalUsers'
						}
					},
					{
						$unwind: { path: '$totalUsers', preserveNullAndEmptyArrays: true }
					},
					{
						$project: {
							totalUsers: { $ifNull: [ '$totalUsers.total', 0 ] }
						}
					}
				],
				lastPeriodActiveUsers: [
					{ $match: lastPeriodDateFilter },
					{
						$group: {
							_id: null,
							userIds: { $addToSet: '$userId' }
						}
					},
					{
						$lookup: {
							from: 'users',
							let: { userIds: '$userIds' },
							pipeline: [ { $match: { $expr: { $in: [ '$_id', '$$userIds' ] }, ...USER_VALIDATION_CHECK } }, { $count: 'total' } ],
							as: 'totalUsers'
						}
					},
					{
						$unwind: { path: '$totalUsers', preserveNullAndEmptyArrays: true }
					},
					{
						$project: {
							totalUsers: { $ifNull: [ '$totalUsers.total', 0 ] }
						}
					}
				]
			}
		}
	];

	const fitData = (await dbService.aggregate(fitModel, scanAggregation))[0];

	const data: any = {
		successRate: +(fitData.successRate?.[0]?.successRate || 0).toFixed(2),
		lastPeriodSuccessRate: +(fitData.lastPeriodSuccessRate?.[0]?.successRate || 0).toFixed(2),
		errorRate: +(fitData.errorRate?.[0]?.errorRate || 0).toFixed(2),
		lastPeriodErrorRate: +(fitData.lastPeriodErrorRate?.[0]?.errorRate || 0).toFixed(2),
		averageRetry: +(fitData.averageRetry?.[0]?.averageRetry || 0).toFixed(2),
		lastPeriodAverageRetry: +(fitData.lastPeriodAverageRetry?.[0]?.averageRetry || 0).toFixed(2),
		activeUsers: fitData.activeUsers?.[0]?.totalUsers || 0,
		lastPeriodActiveUsers: fitData.lastPeriodActiveUsers?.[0]?.totalUsers || 0
	};

	data.lastPeriodSuccessRate = getPercentageChange(data.successRate, data.lastPeriodSuccessRate);
	data.lastPeriodErrorRate = getPercentageChange(data.errorRate, data.lastPeriodErrorRate);
	data.lastPeriodAverageRetry = getPercentageChange(data.averageRetry, data.lastPeriodAverageRetry);
	data.lastPeriodActiveUsers = getPercentageChange(data.activeUsers, data.lastPeriodActiveUsers);

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, data);
};

/**
 * Get try on success rate
 * @param payload
 * @returns
 */
export const getTryOnSuccessRate = async (payload: any) => {
	payload = formatPayloadForGraph(payload);

	const tryOnAggregation: any = [
		{ $match: { createdAt: { $gte: payload.fromDate, $lt: moment(payload.toDate).endOf('day').toDate() } } },
		{
			$group: {
				_id: { $dateToString: { format: payload.format, date: '$createdAt', timezone: '+05:30' } },
				success: { $sum: { $cond: { if: { $eq: [ '$status', true ] }, then: 1, else: 0 } } },
				failure: { $sum: { $cond: { if: { $eq: [ '$status', false ] }, then: 1, else: 0 } } }
			}
		}
	];

	let fitData = await dbService.aggregate(fitModel, tryOnAggregation);

	fitData = formatGraphData(payload, fitData, { success: 0, failure: 0 });

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, fitData);
};

/**
 * Get try on retry rate
 * @param payload
 * @returns
 */
export const getTryOnRetryRate = async (payload: any) => {
	payload = formatPayloadForGraph(payload);

	const retryFitAggregation: any = [
		{ $match: { createdAt: { $gte: payload.fromDate, $lt: moment(payload.toDate).endOf('day').toDate() } } },
		{
			$group: {
				_id: { $dateToString: { format: payload.format, date: '$createdAt', timezone: '+05:30' } },
				retry: { $sum: { $ifNull: [ '$retryCount', 0 ] } }
			}
		}
	];

	let fitData = await dbService.aggregate(fitModel, retryFitAggregation);

	fitData = formatGraphData(payload, fitData, { retry: 0 });

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, fitData);
};

/**
 * Get high retry rate try on
 * @param payload
 * @returns
 */
export const getHighRetryRate = async (payload: any) => {
	const userValidationCheck: any = { ...USER_VALIDATION_CHECK };
	delete userValidationCheck.status;

	const retryCountAggregation: any = [
		{
			$lookup: {
				from: 'users',
				let: { userId: '$userId' },
				pipeline: [ { $match: { ...userValidationCheck, $expr: { $eq: [ '$_id', '$$userId' ] } } }, { $project: { _id: 1, name: 1, email: 1 } } ],
				as: 'users'
			}
		},
		{ $unwind: '$users' },
		{
			$group: {
				_id: '$userId',
				email: { $first: '$users.email' },
				name: { $first: '$users.name' },
				totalTryOnCount: { $sum: 1 },
				retryCount: { $sum: { $ifNull: [ '$retryCount', 0 ] } },
				lastRetryDate: { $last: '$updatedAt' }
			}
		},
		{ $sort: { totalTryOnCount: -1 } },
		{ $limit: 5 }
	];

	const data = await dbService.aggregate(fitModel, retryCountAggregation);

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, { items: data });
};
