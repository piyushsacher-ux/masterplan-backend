import { AI_GERATION_CATEGORIES, AI_MODEL, AVAILABLE_AUTHS } from '../../../commons/constants';
import { deleteFit, generateImage, getFitHistory, regenerateFit, updatePreferedModel } from '../../../controllers/fitController';
import joiUtils from '../../../utils/joiUtils';

const Joi = joiUtils.Joi;
const routes = [
	{
		method: 'POST',
		path: '/v1/user/scan/fit/generate',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			body: {
				_id: Joi.string().required().description('User id.'),
				clothPath: Joi.string().required().description('cloth path.'),
				userPath: Joi.string().required().description('user path.'),
				category: Joi.number()
					.optional()
					.valid(...Object.values(AI_GERATION_CATEGORIES))
					.default(AI_GERATION_CATEGORIES.upper)
					.description('category.')
			},
			group: 'AI',
			description: 'Route to generate ai image.',
			model: 'GenerateAiImage'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: generateImage
	},
	{
		method: 'GET',
		path: '/v1/user/scan/fit/history',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				_id: Joi.string().mongoId().allow('').optional().description('Fit Id'),
				skip: Joi.number().optional().default(0).description('Number of records to skip.'),
				limit: Joi.number().optional().default(10).description('Number of records to limit.'),
				category: Joi.number()
					.optional()
					.valid(...Object.values(AI_GERATION_CATEGORIES))
					.description('category.')
			},
			group: 'AI',
			description: 'Route to get user ai history.',
			model: 'GetFitHistory'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: getFitHistory
	},
	{
		method: 'PUT',
		path: '/v1/user/scan/fit/regenrate/:_id',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			params: {
				_id: Joi.string().mongoId().required().description('Fit Id')
			},
			body: {
				clothPath: Joi.string().optional().description('cloth path.'),
				userPath: Joi.string().optional().description('user path.')
			},
			group: 'AI',
			description: 'Route to regenerate user ai fit.',
			model: 'regenerateFit'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: regenerateFit
	},
	{
		method: 'DELETE',
		path: '/v1/user/scan/fit/:_id',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			params: {
				_id: Joi.string().mongoId().required().description('Fit Id')
			},
			group: 'AI',
			description: 'Route to delete user ai fit.',
			model: 'deleteFit'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: deleteFit
	},
	{
		method: 'PUT',
		path: '/v1/user/scan/fit/prefered/:_id',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			params: {
				_id: Joi.string().mongoId().required().description('Fit Id')
			},
			body: {
				modelPrefered: Joi.number()
					.valid(...Object.values(AI_MODEL))
					.required()
					.description('Model prefered')
					.error(new Error('Invalid model id.'))
			},
			group: 'AI',
			description: 'Route to accept prefered ai model for image.',
			model: 'preferedFitAIModel'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: updatePreferedModel
	}
];

export default routes;
