import { is } from 'bluebird';
import { AVAILABLE_AUTHS, CLOTH_CATEGORIES } from '../../../commons/constants';
import { deleteWardrobeContent, getUserWardrobe, getWardrobeTypes, updateWardrobe, uploadToWardrobe } from '../../../controllers/wardrobeController';
import joiUtils from '../../../utils/joiUtils';

const Joi = joiUtils.Joi;
const routes = [
	{
		method: 'POST',
		path: '/v1/file/wardrobe',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Authorization')
			},
			formData: {
				file: Joi.file({ name: 'file', description: 'Single image file' }),
				body: {
					closetId: Joi.string().mongoId().optional().description('Closet Id'),
					closetName: Joi.string().lowercase().description('Name of the Closet').when('closetId', { is: Joi.exist(), then: Joi.forbidden() })
				}
			},
			group: 'Wardrobe',
			description: 'Route to upload single image to wardrobe.',
			model: 'UploadFileToWardrobe'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: uploadToWardrobe
	},
	{
		method: 'PUT',
		path: '/v1/file/wardrobe/:_id',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Authorization')
			},
			params: {
				_id: Joi.string().mongoId().required().description('Wardrobe Id.')
			},
			body: {
				type: Joi.string().optional().description('Type of the file.'),
				category: Joi.string()
					.optional()
					.valid(...Object.values(CLOTH_CATEGORIES))
					.description('Category of the file.'),
				gender: Joi.string().optional().description('gender of the file.'),
				color: Joi.string().optional().description('color of the file.'),
				pattern: Joi.string().optional().description('pattern of the file.'),
				material: Joi.string().optional().description('material of the file.'),
				season: Joi.string().optional().description('season of the file.'),
				weatherSuitability: Joi.string().optional().description('weatherSuitability of the file.'),
				occasion: Joi.string().optional().description('occasion of the file.'),
				wearTime: Joi.string().optional().description('wearTime of the file.'),
				style: Joi.string().optional().description('style of the file.'),
				closetId: Joi.string().mongoId().optional().description('Closet Id'),
				note: Joi.string().optional().description('note for wardrobe.'),
				name: Joi.string().optional().description('name for wardrobe.'),
				isFavourite: Joi.boolean().optional().description('isFavourite of the wardrobe.')
			},
			group: 'Wardrobe',
			description: 'Route to update wardrobe.',
			model: 'UpdateToWardrobe'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: updateWardrobe
	},
	{
		method: 'GET',
		path: '/v1/user/wardrobe',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				_id: Joi.string().mongoId().optional().description('Id of the wardrobe.'),
				skip: Joi.number().optional().default(0).description('Number of records to skip.'),
				limit: Joi.number().optional().default(10).description('Number of records to limit.'),
				closetId: Joi.string().mongoId().optional().description('Closet Id'),
				search: Joi.string().optional().description('Search term to filter wardrobe.'),
				type: Joi.string().optional().description('Type of the file.'),
				category: Joi.string()
					.optional()
					.valid(...Object.values(CLOTH_CATEGORIES))
					.description('Category of the file.'),
				color: Joi.string().optional().description('color of the file.'),
				pattern: Joi.string().optional().description('pattern of the file.'),
				material: Joi.string().optional().description('material of the file.'),
				season: Joi.string().optional().description('season of the file.'),
				weatherSuitability: Joi.string().optional().description('weatherSuitability of the file.'),
				occasion: Joi.string().optional().description('occasion of the file.'),
				wearTime: Joi.string().optional().description('wearTime of the file.'),
				style: Joi.string().optional().description('style of the file.')
			},
			group: 'Wardrobe',
			description: 'Route to get user wardrobe.',
			model: 'GetWardrobe'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: getUserWardrobe
	},
	{
		method: 'DELETE',
		path: '/v1/user/wardrobe/:_id',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			params: {
				_id: Joi.string().mongoId().required().description('File Id.')
			},
			group: 'Wardrobe',
			description: 'Route to delete user wardrobe.',
			model: 'DeleteWardrobe'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: deleteWardrobeContent
	},
	{
		method: 'GET',
		path: '/v1/user/wardrobe/types',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				type: Joi.string().optional().description('Type of the wardrobe')
			},
			group: 'Wardrobe',
			description: 'Route to get user wardrobe types.',
			model: 'GetWardrobeTypes'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: getWardrobeTypes
	}
];

export default routes;
