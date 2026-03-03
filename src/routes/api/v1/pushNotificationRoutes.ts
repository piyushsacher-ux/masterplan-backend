import joiUtils from '../../../utils/joiUtils';
import { AVAILABLE_AUTHS, DAY_FILTER, NOTIFICATION_STATUS, NOTIFICATION_TYPE, REGEX } from '../../../commons/constants';
import { createNotification, getNotifications, deleteNotification, updateNotification, updateNotificationStatus, getNotificationStats, duplicateNotification } from '../../../controllers/pushNotificationController';

const Joi = joiUtils.Joi;

const routes: any = [
	{
		method: 'POST',
		path: '/v1/push-notification',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			body: {
				title: Joi.string().required().max(50).description('Notification Title.'),
				body: Joi.string().required().max(300).description('Notification Body.'),
				image: Joi.string().optional().description('Notification Image.'),
				type: Joi.number().valid(NOTIFICATION_TYPE.ONE_TIME, NOTIFICATION_TYPE.DAILY, NOTIFICATION_TYPE.WEEKLY, NOTIFICATION_TYPE.MONTHLY, NOTIFICATION_TYPE.YEARLY).default(NOTIFICATION_TYPE.DAILY),
				date: Joi.alternatives()
					.conditional('type', {
						switch: [
							{
								is: NOTIFICATION_TYPE.ONE_TIME,
								then: Joi.object({
									date: Joi.number().min(1).max(31).required(),
									month: Joi.number().min(0).max(11).required(),
									year: Joi.number().min(2025).required(),
									time: Joi.string().regex(REGEX.TIME).required()
								})
							},
							{
								is: NOTIFICATION_TYPE.DAILY,
								then: Joi.object({
									time: Joi.string().pattern(REGEX.TIME).required()
								})
							},
							{
								is: NOTIFICATION_TYPE.WEEKLY,
								then: Joi.object({
									day: Joi.number().min(0).max(6).required(),
									time: Joi.string().regex(REGEX.TIME).required()
								})
							},
							{
								is: NOTIFICATION_TYPE.MONTHLY,
								then: Joi.object({
									date: Joi.number().min(1).max(31).required(),
									time: Joi.string().regex(REGEX.TIME).required()
								})
							},
							{
								is: NOTIFICATION_TYPE.YEARLY,
								then: Joi.object({
									date: Joi.number().min(1).max(31).required(),
									month: Joi.number().min(0).max(11).required(),
									time: Joi.string().regex(REGEX.TIME).required()
								})
							}
						],
						otherwise: Joi.forbidden()
					})
					.required()
					.description('Notification Date.'),
				startDate: Joi.date().timeMustBeGreaterToday().description('From date.').when('type', {
					is: NOTIFICATION_TYPE.ONE_TIME,
					then: Joi.forbidden(),
					otherwise: Joi.required()
				}),
				endDate: Joi.date().min(Joi.ref('startDate')).description('To date.').when('type', {
					is: NOTIFICATION_TYPE.ONE_TIME,
					then: Joi.forbidden(),
					otherwise: Joi.required()
				}),
				userIds: Joi.array().items(Joi.string().trim().mongoId()).required().description('Users Array.')
			},
			group: 'Notification',
			description: 'Route to create a notification.',
			model: 'CreateNotification'
		},
		auth: AVAILABLE_AUTHS.ADMIN,
		handler: createNotification
	},
	{
		method: 'PUT',
		path: '/v1/push-notification/:notificationId',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			params: {
				notificationId: Joi.string().trim().mongoId().required().description('Notification id.')
			},
			body: {
				title: Joi.string().required().max(50).description('Notification Title.'),
				body: Joi.string().required().max(300).description('Notification Body.'),
				image: Joi.string().optional().description('Notification Image.'),
				type: Joi.number().valid(NOTIFICATION_TYPE.ONE_TIME, NOTIFICATION_TYPE.DAILY, NOTIFICATION_TYPE.WEEKLY, NOTIFICATION_TYPE.MONTHLY, NOTIFICATION_TYPE.YEARLY).default(NOTIFICATION_TYPE.ONE_TIME),
				date: Joi.alternatives()
					.conditional('type', {
						switch: [
							{
								is: NOTIFICATION_TYPE.ONE_TIME,
								then: Joi.object({
									date: Joi.number().min(1).max(31).required(),
									month: Joi.number().min(0).max(11).required(),
									year: Joi.number().min(2025).required(),
									time: Joi.string().regex(REGEX.TIME).required()
								})
							},
							{
								is: NOTIFICATION_TYPE.DAILY,
								then: Joi.object({
									time: Joi.string().pattern(REGEX.TIME).required()
								})
							},
							{
								is: NOTIFICATION_TYPE.WEEKLY,
								then: Joi.object({
									day: Joi.number().min(0).max(6).required(),
									time: Joi.string().regex(REGEX.TIME).required()
								})
							},
							{
								is: NOTIFICATION_TYPE.MONTHLY,
								then: Joi.object({
									date: Joi.number().min(1).max(31).required(),
									time: Joi.string().regex(REGEX.TIME).required()
								})
							},
							{
								is: NOTIFICATION_TYPE.YEARLY,
								then: Joi.object({
									date: Joi.number().min(1).max(31).required(),
									month: Joi.number().min(0).max(11).required(),
									time: Joi.string().regex(REGEX.TIME).required()
								})
							}
						],
						otherwise: Joi.forbidden()
					})
					.required()
					.description('Notification Date.'),
				startDate: Joi.date().timeMustBeGreaterToday().optional().description('From date.'),
				endDate: Joi.date().min(Joi.ref('startDate')).optional().description('To date.'),
				userIds: Joi.array().items(Joi.string().trim().mongoId()).required().description('Users Array.')
			},
			group: 'Notification',
			description: 'Route to update a notification.',
			model: 'UpdateNotification'
		},
		auth: AVAILABLE_AUTHS.ADMIN,
		handler: updateNotification
	},
	{
		method: 'POST',
		path: '/v1/push-notification/:notificationId/duplicate',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			params: {
				notificationId: Joi.string().trim().mongoId().required().description('Notification id.')
			},
			body: {
				title: Joi.string().required().max(50).description('Notification Title.'),
				body: Joi.string().required().max(300).description('Notification Body.'),
				image: Joi.string().optional().description('Notification Image.'),
				type: Joi.number().valid(NOTIFICATION_TYPE.ONE_TIME, NOTIFICATION_TYPE.DAILY, NOTIFICATION_TYPE.WEEKLY, NOTIFICATION_TYPE.MONTHLY, NOTIFICATION_TYPE.YEARLY).default(NOTIFICATION_TYPE.ONE_TIME),
				date: Joi.alternatives()
					.conditional('type', {
						switch: [
							{
								is: NOTIFICATION_TYPE.ONE_TIME,
								then: Joi.object({
									date: Joi.number().min(1).max(31).required(),
									month: Joi.number().min(0).max(11).required(),
									year: Joi.number().min(2025).required(),
									time: Joi.string().regex(REGEX.TIME).required()
								})
							},
							{
								is: NOTIFICATION_TYPE.DAILY,
								then: Joi.object({
									time: Joi.string().pattern(REGEX.TIME).required()
								})
							},
							{
								is: NOTIFICATION_TYPE.WEEKLY,
								then: Joi.object({
									day: Joi.number().min(0).max(6).required(),
									time: Joi.string().regex(REGEX.TIME).required()
								})
							},
							{
								is: NOTIFICATION_TYPE.MONTHLY,
								then: Joi.object({
									date: Joi.number().min(1).max(31).required(),
									time: Joi.string().regex(REGEX.TIME).required()
								})
							},
							{
								is: NOTIFICATION_TYPE.YEARLY,
								then: Joi.object({
									date: Joi.number().min(1).max(31).required(),
									month: Joi.number().min(0).max(11).required(),
									time: Joi.string().regex(REGEX.TIME).required()
								})
							}
						],
						otherwise: Joi.forbidden()
					})
					.required()
					.description('Notification Date.'),
				startDate: Joi.date().timeMustBeGreaterToday().optional().description('From date.'),
				endDate: Joi.date().min(Joi.ref('startDate')).optional().description('To date.'),
				userIds: Joi.array().items(Joi.string().trim().mongoId()).required().description('Users Array.')
			},
			group: 'Notification',
			description: 'Route to duplicate a notification.',
			model: 'DuplicateNotification'
		},
		auth: AVAILABLE_AUTHS.ADMIN,
		handler: duplicateNotification
	},
	{
		method: 'GET',
		path: '/v1/push-notification',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				dayFilter: Joi.number()
					.optional()
					.valid(...Object.values(DAY_FILTER))
					.description('Day filter to filter users.'),
				notificationId: Joi.string().mongoId().optional().description('User ID to fetch specific user details.'),
				skip: Joi.number().optional().default(0).description('Number of records to skip.'),
				limit: Joi.number().optional().default(10).description('Number of records to return.'),
				searchString: Joi.string().optional().description('Search term to filter users.'),
				sortKey: Joi.string().default('createdAt').valid('createdAt', 'title').optional().description('Set sort key'),
				sortOrder: Joi.number().default(-1).valid(1, -1).optional().description('Set sort order')
			},
			group: 'Notification',
			description: 'Route to fetch notification details.',
			model: 'GetNotifications'
		},
		auth: AVAILABLE_AUTHS.ADMIN,
		handler: getNotifications
	},
	{
		method: 'GET',
		path: '/v1/push-notification/:notificationId',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			params: {
				notificationId: Joi.string().trim().mongoId().required().description('Notification id.')
			},
			query: {
				skip: Joi.number().optional().default(0).description('Number of records to skip.'),
				limit: Joi.number().optional().default(10).description('Number of records to return.'),
				sortKey: Joi.string().default('createdAt').valid('createdAt', 'successCount', 'failureCount').optional().description('Set sort key'),
				sortOrder: Joi.number().default(-1).valid(1, -1).optional().description('Set sort order')
			},
			group: 'Notification',
			description: 'Route to fetch notification stats details.',
			model: 'GetNotificationStats'
		},
		auth: AVAILABLE_AUTHS.ADMIN,
		handler: getNotificationStats
	},
	{
		method: 'PATCH',
		path: '/v1/push-notification/:notificationId',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Admin\'s JWT token.')
			},
			params: {
				notificationId: Joi.string().trim().mongoId().required().description('Notification id.')
			},
			body: {
				status: Joi.number().valid(NOTIFICATION_STATUS.ACTIVE, NOTIFICATION_STATUS.INACTIVE).required().description('Notification status.')
			},
			group: 'Notification',
			description: 'Route to update notification status.',
			model: 'UpdateNotificationStatus'
		},
		auth: AVAILABLE_AUTHS.ADMIN,
		handler: updateNotificationStatus
	},
	{
		method: 'DELETE',
		path: '/v1/push-notification/:notificationId',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Admin\'s JWT token.')
			},
			params: {
				notificationId: Joi.string().trim().mongoId().required().description('Notification id.')
			},
			group: 'Notification',
			description: 'Route to delete notifications.',
			model: 'DeleteNotifications'
		},
		auth: AVAILABLE_AUTHS.ADMIN,
		handler: deleteNotification
	}
];

export default routes;
