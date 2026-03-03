import CONFIG from '../config';
import fitModel from '../models/fitModel';
import userModel from '../models/userModel';
import scansModel from '../models/scansModel';
import dbService from '../services/databaseService';
import errorLogsModel from '../models/errorLogsModel';
import aiSettingsModel from '../models/aiSettingsModel';
import measurementModel from '../models/measurementModel';
import userGalleryModel from '../models/userGalleryModel';
import { uploadFile } from '../services/fileUploadService';
import { createErrorResponse, createSuccessResponse } from '../commons/responseHelpers';
import { convertCMToInch, convertInchToCM, generateCompleteFileUrl, generateCompleteFileUrlAggregate, getMeasurementFromAI } from '../utils/utils';
import { AI_SETTINGS_TYPE, DUMMY_MEASUREMENT_DATA, ERROR_LOGS_TYPES, ERROR_TYPES, IN_APP_NOTIFICATION_TYPE, LENGTH_UNIT, MEASUREMENT_STAT_TYPE, MEASUREMENT_TYPE, NOTIFICATION_CONTENT, RESPONSE_MESSAGES, UPLOAD_FILE_TYPE } from '../commons/constants';
import { saveSingleNotification } from '../services/notificationService';

/**
 * Adds a new user scan profile to the database.
 * @param payload
 * @returns
 */
export const addUserScanProfile = async (payload: any) => {
	const { name, dob, gender, height, weight, profilePicture, measurement, lengthUnit, weightUnit } = payload;

	// check alread exist scanProfile with same name
	const existingScanProfile = await dbService.findOne(scansModel, { userId: payload.user._id, name });
	if (existingScanProfile) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.PROFILE_ALREADY_EXISTS_WITH_SAME_NAME, ERROR_TYPES.BAD_REQUEST);
	}

	// Create new user
	const newUser = {
		name,
		dob,
		gender,
		height,
		measurement,
		weight,
		userId: payload.user._id,
		profilePicture,
		lengthUnit,
		weightUnit
	};

	let createdUser = await dbService.create(scansModel, newUser);
	if (!createdUser) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.ERROR_REGISTERING_USER, ERROR_TYPES.INTERNAL_SERVER_ERROR);
	}

	createdUser = createdUser.toObject();
	createdUser.profilePictureUrl = createdUser.profilePicture ? generateCompleteFileUrl(createdUser.profilePicture) : '';

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.PROFILE_UPDATED_SUCCESSFULLY, createdUser);
};

/**
 * Fetches a user scan profile from the database.
 * @param payload
 * @returns
 */
export const getUserScanProfile = async (payload: any) => {
	const { _id, generateCount, hasScanCount, sortKey, sortOrder } = payload;

	const pipeline = [
		{
			$match: {
				userId: payload.user._id,
				...(_id ? { _id } : {}),
				...(hasScanCount ? { scansCount: { $gt: 0 } } : {})
			}
		},
		{
			$addFields: {
				profilePictureUrl: generateCompleteFileUrlAggregate('$profilePicture')
			}
		},
		{ $sort: { [sortKey]: sortOrder } },
		{
			$facet: {
				data: [
					{ $skip: payload.skip },
					{ $limit: payload.limit },
					...(generateCount ? [ { $lookup: { from: 'fitHistory', let: { id: '$_id' }, pipeline: [ { $match: { $expr: { $eq: [ '$$id', '$profileId' ] } } }, { $count: 'count' } ], as: 'generationCount' } } ] : []),

					...(generateCount ? [ { $addFields: { generationCount: { $ifNull: [ { $arrayElemAt: [ '$generationCount.count', 0 ] }, 0 ] } } } ] : [])
				],
				total: [ { $count: 'total' } ]
			}
		}
	];
	const data = (await dbService.aggregate(scansModel, pipeline))[0];
	const totalCount = data.total.length ? data.total[0].total : 0;

	if (_id && !totalCount) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.PROFILE_DOES_NOT_EXIST, ERROR_TYPES.DATA_NOT_FOUND);
	}

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, { items: data.data, totalCount });
};

/**
 * Updates a user scan profile with the provided details.
 * @param payload
 * @returns
 */
export const updateUserScanProfile = async (payload: any) => {
	const { _id, name, height, weight, gender, dob, profilePicture, measurement, measurementId, lengthUnit, weightUnit } = payload;

	const updationPayload = { name, height, weight, dob, gender, profilePicture, measurement, lengthUnit, weightUnit };
	const updatedUser = await dbService.findOneAndUpdate(scansModel, { _id: _id, userId: payload.user._id }, { $set: updationPayload }, { new: true });

	// update userModel if scan profile is default
	await dbService.updateOne(userModel, { _id: _id }, { $set: updationPayload });
	if (!updatedUser) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.PROFILE_DOES_NOT_EXIST, ERROR_TYPES.DATA_NOT_FOUND);
	}

	if (measurementId) {
		const measurementData = await dbService.findOne(measurementModel, { _id: measurementId, userId: payload.user._id, profileId: updatedUser._id });
		if (!measurementData) {
			throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.MEASUREMENT_DOES_NOT_EXIST, ERROR_TYPES.DATA_NOT_FOUND);
		}

		delete updationPayload.measurement;
		const measurementPayload = { ...measurementData, ...measurement, ...updationPayload, type: MEASUREMENT_TYPE.UPDATE, measurementId };

		delete measurementPayload._id;
		const updateMeasurementData = await dbService.create(measurementModel, measurementPayload);
		await dbService.findOneAndUpdate(scansModel, { _id: updatedUser._id }, { $inc: { scansCount: 1 }, $set: { lastScan: updateMeasurementData?.createdAt } });
	}

	const generationCount = await dbService.count(fitModel, { profileId: updatedUser._id });

	const data = updatedUser;
	data.generationCount = generationCount;
	data.profilePictureUrl = data.profilePicture ? generateCompleteFileUrl(data.profilePicture) : '';

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.PROFILE_UPDATED_SUCCESSFULLY, data);
};

/**
 * Deletes a user scan profile from the database.
 * @param payload
 * @returns
 */
export const deleteUserScanProfile = async (payload: any) => {
	const deletedUser = await dbService.findOneAndDelete(scansModel, { _id: payload._id, userId: payload.user._id, isDefault: { $ne: true } });
	if (!deletedUser) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.PROFILE_DOES_NOT_EXIST, ERROR_TYPES.DATA_NOT_FOUND);
	}

	await dbService.deleteMany(measurementModel, { profileId: payload._id });

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.PROFILE_DELETED_SUCCESSFULLY);
};

/**
 * Uploads the given files to the user's gallery.
 * @param payload
 * @returns
 */
export const uploadToGallery = async (payload: any) => {
	const files = [];
	const { scanProfileId, type } = payload;
	const userId = payload.user._id;

	if (Object.values(payload.file)?.length) {
		payload.files = [ payload.file ];
	}

	if (!payload.files?.length) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.FILE_NOT_FOUND, ERROR_TYPES.BAD_REQUEST);
	}

	const profileExist = await scansModel.findOne({ _id: scanProfileId, userId });
	if (!profileExist) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.PROFILE_DOES_NOT_EXIST, ERROR_TYPES.DATA_NOT_FOUND);
	}

	for (let count = 0; count < payload.files.length; count++) {
		const filePath: any = await uploadFile({ ...payload, file: payload.files[count], pathName: payload.pathName });
		files.push({ name: payload.files[count].originalname, userId, filePath: filePath.filePath, scanProfileId, type });
	}

	const data = await userGalleryModel.insertMany(files);

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.FILE_UPLOADED_SUCCESSFULLY, { data });
};

/**
 * Retrieves a paginated gallery of images associated with a user's scan profile.
 * @param payload
 * @returns
 */
export const getScanProfileGallery = async (payload: any) => {
	const { scanProfileId } = payload;

	const data = (
		await dbService.aggregate(userGalleryModel, [
			{ $match: { userId: payload.user._id, scanProfileId, type: UPLOAD_FILE_TYPE.USER_GALLERY } },
			{
				$addFields: {
					fileUrl: generateCompleteFileUrlAggregate('$filePath')
				}
			},
			{
				$facet: {
					data: [ { $skip: payload.skip }, { $limit: payload.limit } ],
					total: [ { $count: 'total' } ]
				}
			}
		])
	)[0];
	const totalCount = data.total.length ? data.total[0].total : 0;

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, { items: data.data, totalCount });
};

/**
 * Deletes a file from the user gallery.
 * @param payload
 * @returns
 */
export const deleteScanProfileGalleryContent = async (payload: any) => {
	const { scanProfileId, _id } = payload;

	const data = await dbService.findOneAndDelete(userGalleryModel, { _id, userId: payload.user._id, scanProfileId, type: UPLOAD_FILE_TYPE.USER_GALLERY });
	if (!data) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.FILE_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.FILE_DELETED_SUCCESSFULLY);
};

/**
 * Predicts user measurements by calling an AI model.
 * @param payload
 * @returns
 */
export const predictUserMeasurement = async (payload: any) => {
	const { profileId, height, lengthUnit, weight, weightUnit } = payload;

	// const heightInCm = lengthUnit === LENGTH_UNIT.CM ? height : convertInchToCM(height);

	// if (heightInCm >= 300 || height < 20) {
	// 	throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.HEIGHT_DOES_NOT_SEEMS_VALID, ERROR_TYPES.BAD_REQUEST);
	// }

	const scanProfile = await scansModel.findOne({ _id: profileId, userId: payload.user._id });
	if (!scanProfile) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.PROFILE_DOES_NOT_EXIST, ERROR_TYPES.DATA_NOT_FOUND);
	}

	payload.type = UPLOAD_FILE_TYPE.USER_SCAN_PROFILE;
	// check file is image or video
	if (!payload.file || !payload.file.mimetype || !(payload.file.mimetype.startsWith('image/') || payload.file.mimetype.startsWith('video/'))) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.INVALID_FILE_TYPE, ERROR_TYPES.BAD_REQUEST);
	}

	const filePath: any = await uploadFile(payload);
	if (!filePath.fileUrl) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.FILE_UPLOAD_FAILED, ERROR_TYPES.INTERNAL_SERVER_ERROR);
	}

	const aiSetting = await dbService.findOne(aiSettingsModel, { type: AI_SETTINGS_TYPE.measurementAI });
	const apiUrl = (aiSetting?.url ?? CONFIG.AI_MEASURE_URL) + '/process-video';

	// call to ml model
	try {
		const data: any = CONFIG.DUMMY_DATA_FOR_MEASUREMENT ? DUMMY_MEASUREMENT_DATA : (await getMeasurementFromAI(apiUrl, filePath.fileUrl, payload.user.gender))['data'] || {};

		[ 'neck', 'height', 'waist', 'belly', 'chest', 'wrist', 'arms', 'thigh', 'shoulder', 'hips', 'ankle', 'bicep', 'forearm', 'calf', 'head', 'insideThighLeg', 'shoulderToCrotch' ].forEach((key) => {
			if (data[key] && lengthUnit === LENGTH_UNIT.INCH) {
				data[key] = convertCMToInch(data[key]);
			} else if (!data[key]) {
				data[key] = 0;
			}
		});

		let result = await measurementModel.create({ ...data, profileId, userId: payload.user._id, fileUsed: filePath.filePath, name: scanProfile.name, gender: scanProfile.gender, dob: scanProfile.dob, weight, profilePicture: scanProfile.profilePicture, type: MEASUREMENT_TYPE.UPDATE, lengthUnit, weightUnit, height });

		if (!result) {
			throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.MEASUREMENT_PREDICTION_FAILED, ERROR_TYPES.INTERNAL_SERVER_ERROR);
		}

		// update scans count
		result = result.toObject();
		result.updateScanProfile = await dbService.findOneAndUpdate(scansModel, { _id: profileId }, { $inc: { scansCount: 1 }, $set: { lastScan: result?.createdAt, measurement: data } });

		await saveSingleNotification({
			userId: payload.user._id,
			title: NOTIFICATION_CONTENT.MEASUREMENT_SUCCESS.TITLE,
			body: NOTIFICATION_CONTENT.MEASUREMENT_SUCCESS.BODY,
			type: IN_APP_NOTIFICATION_TYPE.MEASUREMENT_SUCCESS,
			deviceToken: payload.user.deviceToken,
			senderId: payload.user._id,
			data: { measurementId: result._id.toString() }
		});
		return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, result);
	} catch (e: any) {
		console.log(e);
		await dbService.create(errorLogsModel, { message: RESPONSE_MESSAGES.MEASUREMENT_PREDICTION_FAILED, userId: payload.user._id, errorType: ERROR_LOGS_TYPES.MEASUREMENT_PREDICTION_FAILED, stackTrace: e.stack });
		const result = await dbService.create(measurementModel, {
			profileId,
			userId: payload.user._id,
			fileUsed: filePath.filePath,
			name: scanProfile.name,
			gender: scanProfile.gender,
			dob: scanProfile.dob,
			weight,
			profilePicture: scanProfile.profilePicture,
			type: MEASUREMENT_TYPE.AI,
			lengthUnit,
			weightUnit,
			height,
			status: MEASUREMENT_STAT_TYPE.FAILED
		});
		await saveSingleNotification({
			userId: payload.user._id,
			title: NOTIFICATION_CONTENT.MEASUREMENT_FAILED.TITLE,
			body: NOTIFICATION_CONTENT.MEASUREMENT_FAILED.BODY,
			type: IN_APP_NOTIFICATION_TYPE.MEASUREMENT_FAILED,
			deviceToken: payload.user.deviceToken,
			data: { measurementId: result._id.toString() }
		});
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.MEASUREMENT_PREDICTION_FAILED, ERROR_TYPES.INTERNAL_SERVER_ERROR, { measurementId: result._id });
	}
};

/**
 * Predicts user measurements by calling an AI model.
 * @param payload
 * @returns
 */
export const predictUserMeasurementRetry = async (payload: any) => {
	const measurementData = await dbService.findOne(measurementModel, { _id: payload.measurementId, userId: payload.user._id });
	if (!measurementData) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.MEASUREMENT_DOES_NOT_EXIST, ERROR_TYPES.DATA_NOT_FOUND);
	}

	if (measurementData.status === MEASUREMENT_STAT_TYPE.SUCCESS) {
		return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.MEASUREMENT_ALREADY_PREDICTED, measurementData);
	}

	const scanProfile = await dbService.findOne(scansModel, { _id: measurementData.profileId, userId: payload.user._id });
	if (!scanProfile) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.PROFILE_DOES_NOT_EXIST, ERROR_TYPES.DATA_NOT_FOUND);
	}

	const fileUrl = CONFIG.UPLOAD_TO_S3_BUCKET ? `${CONFIG.S3_BUCKET.cloudfrontUrl}/${measurementData.fileUsed}` : `${CONFIG.SERVER_URL}/${measurementData.fileUsed}`;

	const aiSetting = await dbService.findOne(aiSettingsModel, { type: AI_SETTINGS_TYPE.measurementAI });
	const apiUrl = (aiSetting?.url ?? CONFIG.AI_MEASURE_URL) + '//process-video';

	// call to ml model
	try {
		const data: any = CONFIG.DUMMY_DATA_FOR_MEASUREMENT ? DUMMY_MEASUREMENT_DATA : (await getMeasurementFromAI(apiUrl, fileUrl, payload.user.gender))['data'] || {};

		[ 'neck', 'height', 'waist', 'belly', 'chest', 'wrist', 'arms', 'thigh', 'shoulder', 'hips', 'ankle', 'bicep', 'forearm', 'calf', 'head', 'insideThighLeg', 'shoulderToCrotch' ].forEach((key) => {
			if (data[key] && measurementData.lengthUnit === LENGTH_UNIT.INCH) {
				data[key] = convertCMToInch(data[key]);
			} else if (!data[key]) {
				data[key] = 0;
			}
		});

		let result = await dbService.findOneAndUpdate(measurementModel, { _id: payload.measurementId }, { $set: { ...data, type: MEASUREMENT_TYPE.UPDATE, status: MEASUREMENT_STAT_TYPE.SUCCESS }, $inc: { retryCount: 1 } });

		if (!result) {
			throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.MEASUREMENT_PREDICTION_FAILED, ERROR_TYPES.INTERNAL_SERVER_ERROR);
		}

		// update scans count
		result = result.toObject();
		result.updateScanProfile = await dbService.findOneAndUpdate(scansModel, { _id: measurementData.profileId }, { $inc: { scansCount: 1 }, $set: { lastScan: result?.createdAt, measurement: data } });
		await saveSingleNotification({
			userId: payload.user._id,
			title: NOTIFICATION_CONTENT.MEASUREMENT_SUCCESS.TITLE,
			body: NOTIFICATION_CONTENT.MEASUREMENT_SUCCESS.BODY,
			type: IN_APP_NOTIFICATION_TYPE.MEASUREMENT_SUCCESS,
			deviceToken: payload.user.deviceToken,
			senderId: payload.user._id,
			data: { measurementId: result._id.toString() }
		});
		return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, result);
	} catch (err: any) {
		await dbService.create(errorLogsModel, { message: RESPONSE_MESSAGES.MEASUREMENT_PREDICTION_FAILED, userId: payload.user._id, errorType: ERROR_LOGS_TYPES.MEASUREMENT_PREDICTION_FAILED, stackTrace: err.stack });
		const result = await dbService.findOneAndUpdate(measurementModel, { _id: payload.measurementId }, { $set: { type: MEASUREMENT_TYPE.AI, status: MEASUREMENT_STAT_TYPE.FAILED }, $inc: { retryCount: 1 } });
		await saveSingleNotification({
			userId: payload.user._id,
			title: NOTIFICATION_CONTENT.MEASUREMENT_FAILED.TITLE,
			body: NOTIFICATION_CONTENT.MEASUREMENT_FAILED.BODY,
			type: IN_APP_NOTIFICATION_TYPE.MEASUREMENT_FAILED,
			deviceToken: payload.user.deviceToken,
			senderId: payload.user._id,
			data: { measurementId: result._id.toString() }
		});
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.MEASUREMENT_PREDICTION_FAILED, ERROR_TYPES.INTERNAL_SERVER_ERROR, result);
	}
};

/**
 * Fetches the measurement history of the user.
 * @param payload
 * @returns
 */
export const getMeasurementHistory = async (payload: any) => {
	const { _id, profileId, type }: { _id?: any; profileId?: any; type: any } = payload;

	const data = (
		await dbService.aggregate(measurementModel, [
			{
				$match: {
					userId: payload.user._id,
					type: type,
					...(_id ? { _id } : {}),
					...(profileId ? { profileId } : {})
				}
			},
			{ $sort: { createdAt: -1 } },
			{
				$facet: {
					data: [
						{ $skip: payload.skip },
						{ $limit: payload.limit },
						{
							$lookup: {
								localField: 'profileId',
								foreignField: '_id',
								from: 'scans',
								as: 'profile',
								pipeline: [
									{
										$project: {
											name: 1,
											gender: 1,
											dob: 1,
											weight: 1,
											profilePicture: 1
										}
									}
								]
							}
						},
						{ $unwind: { path: '$profile', preserveNullAndEmptyArrays: true } },
						{
							$addFields: {
								profilePicture: '$profile.profilePicture',
								profilePictureUrl: generateCompleteFileUrlAggregate('$profile.profilePicture'),
								profile: '$$REMOVE'
							}
						}
					],
					total: [ { $count: 'total' } ]
				}
			}
		])
	)[0];
	const totalCount = data.total.length ? data.total[0].total : 0;

	if (_id && !totalCount) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, { items: data.data, totalCount });
};
