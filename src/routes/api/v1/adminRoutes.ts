import joiUtils from '../../../utils/joiUtils';
import { AVAILABLE_AUTHS, GRAPH_DURATION, MEASUREMENT_STAT_TYPE, DAY_FILTER, USER_STATUS } from '../../../commons/constants';
import { deleteUser, getUserList, updateUserStatus, getUserScans, getErrorLogs, getHighRetryRate, getDashboardStats, getScanTrends, getErrorTrends, fetchZendeskTickets, getTryOnStats, getTryOnSuccessRate, getTryOnRetryRate, getUserTryOn } from '../../../controllers/adminController';

const Joi = joiUtils.Joi;

const routes: any = [
	{
		method: 'GET',
		path: '/v1/admin/dashboard/stats',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				dayFilter: Joi.number()
					.optional()
					.valid(...Object.values(DAY_FILTER))
					.default(DAY_FILTER.LAST_7_DAYS)
					.description('Day filter to filter users.')
			},
			group: 'Admin',
			description: 'Route to fetch dashboard stats.',
			model: 'GetErrorLogs'
		},
		auth: AVAILABLE_AUTHS.ADMIN,
		handler: getDashboardStats
	},
	{
		method: 'GET',
		path: '/v1/admin/dashboard/scan-trends',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				fromDate: Joi.date().optional().description('from date'),
				toDate: Joi.date().optional().description('to date'),
				duration: Joi.number()
					.required()
					.valid(...Object.values(GRAPH_DURATION))
					.description('duration')
			},
			group: 'Admin',
			description: 'Route to fetch scan trends.',
			model: 'GetScanTrends'
		},
		auth: AVAILABLE_AUTHS.ADMIN,
		handler: getScanTrends
	},
	{
		method: 'GET',
		path: '/v1/admin/dashboard/error-trends',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				fromDate: Joi.date().optional().description('from date'),
				toDate: Joi.date().optional().description('to date'),
				duration: Joi.number()
					.required()
					.valid(...Object.values(GRAPH_DURATION))
					.description('duration')
			},
			group: 'Admin',
			description: 'Route to fetch scan trends.',
			model: 'GetErrorTrends'
		},
		auth: AVAILABLE_AUTHS.ADMIN,
		handler: getErrorTrends
	},
	{
		method: 'GET',
		path: '/v1/admin/user',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				userId: Joi.string().trim().mongoId().optional().description('User id'),
				skip: Joi.number().optional().default(0).description('Number of records to skip.'),
				limit: Joi.number().optional().default(10).description('Number of records to return.'),
				isDropdown: Joi.boolean().optional().description('Is list all users'),
				status: Joi.number().optional().valid(USER_STATUS.ACTIVE, USER_STATUS.INACTIVE).description('Search term to filter users.'),
				searchString: Joi.string().optional().description('Search term to filter users.'),
				sortKey: Joi.string().default('createdAt').valid('createdAt', 'name').optional().description('Set sort key'),
				sortOrder: Joi.number().default(-1).valid(1, -1).optional().description('Set sort order')
			},
			group: 'Admin',
			description: 'Route to fetch user details.',
			model: 'GetUserList'
		},
		auth: AVAILABLE_AUTHS.ADMIN,
		handler: getUserList
	},
	{
		method: 'PATCH',
		path: '/v1/admin/user/status',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			body: {
				status: Joi.number().optional().valid(USER_STATUS.ACTIVE, USER_STATUS.INACTIVE).description('Search term to filter users.'),
				userId: Joi.string().trim().mongoId().required().description('User id')
			},
			group: 'Admin',
			description: 'Route to update user status.',
			model: 'updateUserStatus'
		},
		auth: AVAILABLE_AUTHS.ADMIN,
		handler: updateUserStatus
	},
	{
		method: 'DELETE',
		path: '/v1/admin/user',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			body: {
				userId: Joi.string().trim().mongoId().required().description('User id')
			},
			group: 'Admin',
			description: 'Route to delete user details.',
			model: 'deleteUser'
		},
		auth: AVAILABLE_AUTHS.ADMIN,
		handler: deleteUser
	},
	{
		method: 'GET',
		path: '/v1/admin/scan-profile',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				profileId: Joi.string().trim().mongoId().optional().description('User id'),
				status: Joi.number().optional().valid(MEASUREMENT_STAT_TYPE.SUCCESS, MEASUREMENT_STAT_TYPE.FAILED).description('Measurement status filter.'),
				searchString: Joi.string().optional().description('Search term to filter users.'),
				dayFilter: Joi.number()
					.optional()
					.valid(...Object.values(DAY_FILTER))
					.description('Day filter to filter users.'),
				skip: Joi.number().optional().default(0).description('Number of records to skip.'),
				limit: Joi.number().optional().default(10).description('Number of records to return.'),
				isDropdown: Joi.boolean().optional().description('Is list all users'),
				sortKey: Joi.string().default('createdAt').valid('createdAt', 'name').optional().description('Set sort key'),
				sortOrder: Joi.number().default(-1).valid(1, -1).optional().description('Set sort order')
			},
			group: 'Admin',
			description: 'Route to fetch user details.',
			model: 'GetUserScanList'
		},
		auth: AVAILABLE_AUTHS.ADMIN,
		handler: getUserScans
	},
	{
		method: 'GET',
		path: '/v1/admin/try-on',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				profileId: Joi.string().trim().mongoId().optional().description('User id'),
				status: Joi.number().optional().valid(MEASUREMENT_STAT_TYPE.SUCCESS, MEASUREMENT_STAT_TYPE.FAILED).description('Measurement status filter.'),
				searchString: Joi.string().optional().description('Search term to filter users.'),
				dayFilter: Joi.number()
					.optional()
					.valid(...Object.values(DAY_FILTER))
					.description('Day filter to filter users.'),
				skip: Joi.number().optional().default(0).description('Number of records to skip.'),
				limit: Joi.number().optional().default(10).description('Number of records to return.'),
				isDropdown: Joi.boolean().optional().description('Is list all users'),
				sortKey: Joi.string().default('createdAt').valid('createdAt', 'name').optional().description('Set sort key'),
				sortOrder: Joi.number().default(-1).valid(1, -1).optional().description('Set sort order')
			},
			group: 'Admin',
			description: 'Route to fetch user details.',
			model: 'GetUserScanList'
		},
		auth: AVAILABLE_AUTHS.ADMIN,
		handler: getUserTryOn
	},
	{
		method: 'GET',
		path: '/v1/admin/error-logs',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				searchString: Joi.string().optional().description('Search term t     o filter users.'),
				dayFilter: Joi.number()
					.optional()
					.valid(...Object.values(DAY_FILTER))
					.description('Day filter to filter users.'),
				skip: Joi.number().optional().default(0).description('Number of records to skip.'),
				limit: Joi.number().optional().default(10).description('Number of records to return.'),
				isDropdown: Joi.boolean().optional().description('Is list all users'),
				sortKey: Joi.string().default('createdAt').valid('createdAt', 'name').optional().description('Set sort key'),
				sortOrder: Joi.number().default(-1).valid(1, -1).optional().description('Set sort order')
			},
			group: 'Admin',
			description: 'Route to fetch error logs details.',
			model: 'GetErrorLogs'
		},
		auth: AVAILABLE_AUTHS.ADMIN,
		handler: getErrorLogs
	},
	{
		method: 'GET',
		path: '/v1/admin/support-tickets',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				skip: Joi.number().optional().default(0).description('Number of records to skip.'),
				limit: Joi.number().optional().default(10).description('Number of records to return.')
			},
			group: 'Admin',
			description: 'Route to fetch support tickets.',
			model: 'GetSupportTickets'
		},
		auth: AVAILABLE_AUTHS.ADMIN,
		handler: fetchZendeskTickets
	},
	{
		method: 'GET',
		path: '/v1/admin/try-on/stats',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				dayFilter: Joi.number()
					.optional()
					.valid(...Object.values(DAY_FILTER))
					.description('Day filter to filter users.')
			},
			group: 'Admin',
			description: 'Route to fetch try on stats.',
			model: 'GetTryOnStats'
		},
		auth: AVAILABLE_AUTHS.ADMIN,
		handler: getTryOnStats
	},
	{
		method: 'GET',
		path: '/v1/admin/try-on/success-rate',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				fromDate: Joi.date().optional().description('from date'),
				toDate: Joi.date().optional().description('to date'),
				duration: Joi.number()
					.required()
					.valid(...Object.values(GRAPH_DURATION))
					.description('duration')
			},
			group: 'Admin',
			description: 'Route to fetch try on success rate.',
			model: 'GetTryOnSuccessRate'
		},
		auth: AVAILABLE_AUTHS.ADMIN,
		handler: getTryOnSuccessRate
	},
	{
		method: 'GET',
		path: '/v1/admin/try-on/retry-rate',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				fromDate: Joi.date().optional().description('from date'),
				toDate: Joi.date().optional().description('to date'),
				duration: Joi.number()
					.required()
					.valid(...Object.values(GRAPH_DURATION))
					.description('duration')
			},
			group: 'Admin',
			description: 'Route to fetch try on retry rate.',
			model: 'GetTryOnRetryRate'
		},
		auth: AVAILABLE_AUTHS.ADMIN,
		handler: getTryOnRetryRate
	},
	{
		method: 'GET',
		path: '/v1/admin/try-on/user-rates',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			group: 'Admin',
			description: 'Route to fetch high retry rate.',
			model: 'GetTryOnHighRetryRate'
		},
		auth: AVAILABLE_AUTHS.ADMIN,
		handler: getHighRetryRate
	}
];

export default routes;
