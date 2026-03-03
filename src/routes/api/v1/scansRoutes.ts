import { AVAILABLE_AUTHS, GENDERS, LENGTH_UNIT, MEASUREMENT_TYPE, UPLOAD_FILE_TYPE, WEIGHT_UNIT } from '../../../commons/constants';
import { addUserScanProfile, getUserScanProfile, updateUserScanProfile, deleteUserScanProfile, uploadToGallery, getScanProfileGallery, deleteScanProfileGalleryContent, predictUserMeasurement, getMeasurementHistory, predictUserMeasurementRetry } from '../../../controllers/scansController';
import joiUtils from '../../../utils/joiUtils';

const Joi = joiUtils.Joi;
const routes = [
	{
		method: 'POST',
		path: '/v1/user/scan/profile',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			body: {
				profilePicture: Joi.string().optional().description('Profile picture of the user.'),
				name: Joi.string().required().description('Name of the user.'),
				dob: Joi.date().optional().description('Date of birth of the user.'),
				height: Joi.number().optional().min(0).max(300).description('Height of the user.'),
				weight: Joi.number().optional().min(0).description('Weight of the user.'),
				lengthUnit: Joi.number()
					.optional()
					.valid(...Object.values(LENGTH_UNIT))
					.default(LENGTH_UNIT.CM)
					.description('Length unit of the user.'),
				weightUnit: Joi.number()
					.optional()
					.default(WEIGHT_UNIT.KG)
					.valid(...Object.values(WEIGHT_UNIT))
					.description('Weight unit of the user.'),
				gender: Joi.number()
					.required()
					.valid(...Object.values(GENDERS))
					.description('Gender of the user.'),
				measurement: Joi.object()
					.keys({
						neck: Joi.number().required().description('Neck measurement of the user.'),
						chest: Joi.number().required().description('Chest measurement of the user.'),
						waist: Joi.number().required().description('Waist measurement of the user.'),
						hips: Joi.number().required().description('Hip measurement of the user.'),
						thigh: Joi.number().required().description('Thigh measurement of the user.'),
						belly: Joi.number().optional().default(0).description('Calf measurement of the user.'),
						shoulder: Joi.number().required().description('Bicep measurement of the user.'),
						arms: Joi.number().required().description('Forearm measurement of the user.'),
						wrist: Joi.number().required().description('Wrist measurement of the user.'),
						ankle: Joi.number().required().description('Ankle measurement of the user.'),
						bicep: Joi.number().optional().default(0).description('Bicep measurement of the user.'),
						forearm: Joi.number().optional().default(0).description('Forearm measurement of the user.'),
						calf: Joi.number().optional().default(0).description('Calf measurement of the user.'),
						head: Joi.number().optional().default(0).description('Head measurement of the user.'),
						insideThighLeg: Joi.number().optional().default(0).optional().description('InsideThighLeg measurement of the user.'),
						shoulderToCrotch: Joi.number().optional().default(0).description('Shoulder To Crotch measurement of the user.')
					})
					.optional()
					.description('Measurement of the user.')
			},
			group: 'Scan',
			description: 'Route to add user scans and profile.',
			model: 'AddScanProfile'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: addUserScanProfile
	},
	{
		method: 'GET',
		path: '/v1/user/scan/profile',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				_id: Joi.string().mongoId().optional().description('Profile Id'),
				skip: Joi.number().optional().default(0).description('Number of records to skip.'),
				limit: Joi.number().optional().default(10).description('Number of records to limit.'),
				hasScanCount: Joi.boolean().optional().default(false).description('Get profile with scans count.'),
				generateCount: Joi.boolean().optional().default(true).description('Get generated images.'),
				sortKey: Joi.string().default('createdAt').valid('createdAt', 'scansCount', 'lastScan').optional().description('Set sort key'),
				sortOrder: Joi.number().default(-1).valid(1, -1).optional().description('Set sort order')
			},
			group: 'Scan',
			description: 'Route to get user scans and profile.',
			model: 'GetScanProfile'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: getUserScanProfile
	},
	{
		method: 'PUT',
		path: '/v1/user/scan/profile/:_id',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			params: {
				_id: Joi.string().mongoId().required().description('Profile Id')
			},
			body: {
				name: Joi.string().required().description('Name of the user.'),
				dob: Joi.date().optional().allow('').description('Date of birth of the user.'),
				height: Joi.number().optional().min(0).max(300).description('Height of the user.'),
				weight: Joi.number().optional().min(0).description('Weight of the user.'),
				lengthUnit: Joi.number()
					.optional()
					.valid(...Object.values(LENGTH_UNIT))
					.default(LENGTH_UNIT.CM)
					.description('Length unit of the user.'),
				weightUnit: Joi.number()
					.optional()
					.default(WEIGHT_UNIT.KG)
					.valid(...Object.values(WEIGHT_UNIT))
					.description('Weight unit of the user.'),
				profilePicture: Joi.string().optional().description('Profile picture of the user.'),
				gender: Joi.number()
					.required()
					.valid(...Object.values(GENDERS))
					.description('Gender of the user.'),
				measurement: Joi.object()
					.keys({
						neck: Joi.number().required().description('Neck measurement of the user.'),
						chest: Joi.number().required().description('Chest measurement of the user.'),
						waist: Joi.number().required().description('Waist measurement of the user.'),
						hips: Joi.number().required().description('Hip measurement of the user.'),
						thigh: Joi.number().required().description('Thigh measurement of the user.'),
						belly: Joi.number().optional().default(0).description('Calf measurement of the user.'),
						shoulder: Joi.number().required().description('Bicep measurement of the user.'),
						arms: Joi.number().required().description('Forearm measurement of the user.'),
						wrist: Joi.number().required().description('Wrist measurement of the user.'),
						ankle: Joi.number().required().description('Ankle measurement of the user.'),
						bicep: Joi.number().optional().default(0).description('Bicep measurement of the user.'),
						forearm: Joi.number().optional().default(0).description('Forearm measurement of the user.'),
						calf: Joi.number().optional().default(0).description('Calf measurement of the user.'),
						head: Joi.number().optional().default(0).description('Head measurement of the user.'),
						insideThighLeg: Joi.number().optional().default(0).description('InsideThighLeg measurement of the user.'),
						shoulderToCrotch: Joi.number().optional().default(0).description('Shoulder To Crotch measurement of the user.')
					})
					.optional()
					.description('Measurement of the user.'),
				measurementId: Joi.string().mongoId().optional().description('Measurement Id')
			},
			group: 'Scan',
			description: 'Route to update user scans and profile.',
			model: 'updateUserScanProfile'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: updateUserScanProfile
	},
	{
		method: 'POST',
		path: '/v1/user/scan/measurement',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			formData: {
				file: Joi.file({ name: 'file', description: 'Single image file' }),
				body: {
					profileId: Joi.string().mongoId().required().description('Profile Id'),
					height: Joi.number().required().description('Height of the user.'),
					lengthUnit: Joi.number()
						.optional()
						.valid(...Object.values(LENGTH_UNIT))
						.description('Length unit of the user.')
						.default(LENGTH_UNIT.CM),
					weight: Joi.number().required().required().min(0).description('Weight of the user.'),
					weightUnit: Joi.number()
						.optional()
						.default(WEIGHT_UNIT.KG)
						.valid(...Object.values(WEIGHT_UNIT))
						.description('Weight unit of the user.')
				}
			},
			group: 'Scan',
			description: 'Route to predict measurements.',
			model: 'predictUserMeasurement'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: predictUserMeasurement
	},
	{
		method: 'POST',
		path: '/v1/user/scan/measurement/retry/:measurementId',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			params: {
				measurementId: Joi.string().mongoId().required().description('Measurement Id')
			},
			group: 'Scan',
			description: 'Route to predict measurements.',
			model: 'predictUserMeasurement'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: predictUserMeasurementRetry
	},
	{
		method: 'GET',
		path: '/v1/user/scan/measurement',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				profileId: Joi.string().mongoId().optional().description('Profile Id'),
				_id: Joi.string().mongoId().optional().description('Record Id'),
				skip: Joi.number().optional().default(0).description('Number of records to skip.'),
				limit: Joi.number().optional().default(10).description('Number of records to limit.'),
				type: Joi.number()
					.optional()
					.valid(...Object.values(MEASUREMENT_TYPE))
					.default(MEASUREMENT_TYPE.UPDATE)
					.description('Measurement type.')
			},
			group: 'Scan',
			description: 'Route to get history of measurement predictions.',
			model: 'getMeasurementHistory'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: getMeasurementHistory
	},
	{
		method: 'DELETE',
		path: '/v1/user/scan/profile/:_id',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			params: {
				_id: Joi.string().mongoId().required().description('Id of the user.')
			},
			group: 'Scan',
			description: 'Route to user sub profile.',
			model: 'deleteUserScanProfile'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: deleteUserScanProfile
	},
	{
		method: 'POST',
		path: '/v1/file/uploadToGallery/:scanProfileId/:type',
		joiSchemaForSwagger: {
			params: {
				scanProfileId: Joi.string().mongoId().required().description('Id of the profile.'),
				type: Joi.number().valid(UPLOAD_FILE_TYPE.USER_GARMENTS, UPLOAD_FILE_TYPE.USER_GALLERY).required().description('Type of the file.')
			},
			headers: {
				authorization: Joi.string().required().description('Authorization')
			},
			formData: {
				fileArray: Joi.fileArray({ name: 'fileArray', description: 'Item file array', maxCount: 99 }),
				file: Joi.file({ name: 'file', description: 'Single image file' })
			},
			group: 'Scan-Gallery',
			description: 'Route to upload multiple images to gallery.',
			model: 'UploadFilesToGallery'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: uploadToGallery
	},
	{
		method: 'GET',
		path: '/v1/user/scan/gallery/:scanProfileId',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			params: {
				scanProfileId: Joi.string().mongoId().required().description('Id of the profile.')
			},
			query: {
				skip: Joi.number().optional().default(0).description('Number of records to skip.'),
				limit: Joi.number().optional().default(10).description('Number of records to limit.')
			},
			group: 'Scan-Gallery',
			description: 'Route to get sub-profile gallery.',
			model: 'GetScanProfileGallery'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: getScanProfileGallery
	},
	{
		method: 'DELETE',
		path: '/v1/user/scan/gallery/:scanProfileId/:_id',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			params: {
				_id: Joi.string().mongoId().required().description('File Id.'),
				scanProfileId: Joi.string().required().description('Id of the profile.')
			},
			group: 'Scan-Gallery',
			description: 'Route to get sub-profile gallery.',
			model: 'DeleteScanProfileGalleryContent'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: deleteScanProfileGalleryContent
	}
];

export default routes;
