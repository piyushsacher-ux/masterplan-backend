import { AVAILABLE_AUTHS } from '../../../commons/constants';
import { createCloset, getClosets, updateCloset, deleteCloset } from '../../../controllers/closetController';
import joiUtils from '../../../utils/joiUtils';

const Joi = joiUtils.Joi;

const routes = [
	{
		method: 'POST',
		path: '/v1/closet',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			body: {
				name: Joi.string().lowercase().required().description('Closet name')
			},
			group: 'Closet',
			description: 'Create a new closet',
			model: 'CreateCloset'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: createCloset
	},
	{
		method: 'GET',
		path: '/v1/closet',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				_id: Joi.string().mongoId().optional().description('Id'),
				skip: Joi.number().optional().default(0).description('Number of records to skip.'),
				limit: Joi.number().optional().default(10).description('Number of records to limit.'),
				sortKey: Joi.string().default('createdAt').valid('createdAt').optional().description('Set sort key'),
				sortOrder: Joi.number().default(-1).valid(1, -1).optional().description('Set sort order'),
				search: Joi.string().optional().description('Search term to filter posts.')
			},
			group: 'Closet',
			description: 'Get all closets for a user',
			model: 'GetClosets'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: getClosets
	},
	{
		method: 'PUT',
		path: '/v1/closet/:closetId',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			params: {
				closetId: Joi.string().mongoId().required().description('Closet ID')
			},
			body: {
				name: Joi.string().required().description('Updated closet name')
			},
			group: 'Closet',
			description: 'Update a closet',
			model: 'UpdateCloset'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: updateCloset
	},
	{
		method: 'DELETE',
		path: '/v1/closet/:closetId',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			params: {
				closetId: Joi.string().mongoId().required().description('Closet ID')
			},
			group: 'Closet',
			description: 'Soft delete a closet',
			model: 'DeleteCloset'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: deleteCloset
	}
];

export default routes;
