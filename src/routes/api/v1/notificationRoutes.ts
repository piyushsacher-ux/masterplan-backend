import joiUtils from '../../../utils/joiUtils';
import { AVAILABLE_AUTHS, IN_APP_NOTIFICATION_TYPE } from '../../../commons/constants';
import { getUserNotification } from '../../../controllers/notificationController';

const Joi = joiUtils.Joi;

const routes: any = [
	{
		method: 'GET',
		path: '/v1/notification',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				type: Joi.number()
					.optional()
					.valid(...Object.values(IN_APP_NOTIFICATION_TYPE))
					.description('User ID to fetch specific user details.'),
				skip: Joi.number().optional().default(0).description('Number of records to skip.'),
				limit: Joi.number().optional().default(10).description('Number of records to return.'),
				search: Joi.string().optional().description('Search term to filter users.'),
				sortKey: Joi.string().default('createdAt').valid('createdAt', 'title').optional().description('Set sort key'),
				sortOrder: Joi.number().default(-1).valid(1, -1).optional().description('Set sort order')
			},
			group: 'Notification',
			description: 'Route to fetch notification details for user.',
			model: 'GetNotifications'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: getUserNotification
	}
];

export default routes;
