import { AVAILABLE_AUTHS } from '../../../commons/constants';
import { createSearch, getSearches, removeSearch } from '../../../controllers/searchController';
import joiUtils from '../../../utils/joiUtils';

const Joi = joiUtils.Joi;

const routes = [
	{
		method: 'POST',
		path: '/v1/search',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			body: {
				userId: Joi.string().mongoId().optional().description('User ID'),
				text: Joi.string().optional().description('Search text').when('userId', {
					is: Joi.exist(),
					then: Joi.forbidden(),
					otherwise: Joi.required()
				})
			},
			group: 'Search',
			description: 'Create a new search',
			model: 'CreateSearch'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: createSearch
	},
	{
		method: 'GET',
		path: '/v1/search',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				skip: Joi.number().optional().default(0).description('Number of records to skip.'),
				limit: Joi.number().optional().default(10).description('Number of records to limit.')
			},
			group: 'Search',
			description: 'Get all searches for a user',
			model: 'GetSearches'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: getSearches
	},
	{
		method: 'DELETE',
		path: '/v1/search/:_id',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			params: {
				_id: Joi.string().mongoId().required().description('Search ID')
			},
			group: 'Search',
			description: 'Soft delete a search',
			model: 'DeleteSearch'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: removeSearch
	}
];

export default routes;
