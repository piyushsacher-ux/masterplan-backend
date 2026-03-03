import config from '../config';
import fitModel from '../models/fitModel';
import scansModel from '../models/scansModel';
import dbService from '../services/databaseService';
import errorLogsModel from '../models/errorLogsModel';
import aiSettingsModel from '../models/aiSettingsModel';
import { createErrorResponse, createSuccessResponse } from '../commons/responseHelpers';
import { checkPing, generateAiImage, generateAiImageByLeffa, generateCompleteFileUrl, generateCompleteFileUrlAggregate } from '../utils/utils';
import { AI_MODEL, AI_SETTINGS_TYPE, DUMMY_AI_OUTPUT, ERROR_LOGS_TYPES, ERROR_TYPES, GENERATION_ERROR_CODES, IN_APP_NOTIFICATION_TYPE, NOTIFICATION_CONTENT, RESPONSE_MESSAGES, UPLOAD_FILE_TYPE } from '../commons/constants';
import userGalleryModel from '../models/userGalleryModel';
import { saveSingleNotification } from '../services/notificationService';

/**
 * Generates AI-based images using provided user and cloth paths.
 * @param payload
 * @returns
 */
export const generateImage = async (payload: any) => {
	const { clothPath, userPath, _id, category } = payload;
	const scanProfile = await dbService.findOne(scansModel, { _id, userId: payload.user._id });
	if (!scanProfile) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}

	const output = config.DUMMY_DATA_FOR_TRY_ON ? DUMMY_AI_OUTPUT : [];

	if (!config.DUMMY_DATA_FOR_TRY_ON) {
		const aiSettingFitdit = await dbService.findOne(aiSettingsModel, { type: AI_SETTINGS_TYPE.fitditAI });
		const aiUrl = aiSettingFitdit.url || config.AI_BASE_URL;

		try {
			const clothPathUrl = generateCompleteFileUrl(clothPath);
			const userPathUrl = generateCompleteFileUrl(userPath);

			const aiResults: any = await Promise.allSettled([ generateAiImage(userPathUrl, clothPathUrl, aiUrl, payload.user._id, category), generateAiImageByLeffa(userPathUrl, clothPathUrl, payload.user._id, category) ]);
			const generatedImage = aiResults[0].status === 'fulfilled' ? (aiResults[0] as PromiseFulfilledResult<any>).value : null;
			const leffaResult = aiResults[1].status === 'fulfilled' ? (aiResults[1] as PromiseFulfilledResult<any>).value : null;

			if (generatedImage?.data?.result) {
				output.push({
					result: generatedImage?.data?.result,
					model: AI_MODEL.fitdit
				});
			}

			if (leffaResult?.data?.result) {
				output.push({
					result: leffaResult?.data?.result,
					model: AI_MODEL.leffa
				});
			}
		} catch (err: any) {
			let result;
			if ((err instanceof Error && err.message.includes('timeout')) || err.response.status === 524) {
				result = await dbService.create(fitModel, { clothPath, userPath, userId: payload.user._id, profileId: _id, status: false, errorCode: GENERATION_ERROR_CODES.REQUEST_TIMED_OUT, category });
				await dbService.create(errorLogsModel, { message: err.message, userId: payload.user._id, errorType: ERROR_LOGS_TYPES.REQUEST_TIMED_OUT, stackTrace: err.stack });
			} else {
				result = await dbService.create(fitModel, { clothPath, userPath, userId: payload.user._id, profileId: _id, status: false, errorCode: GENERATION_ERROR_CODES.SERVER_FAILED, category });
				await dbService.create(errorLogsModel, { message: err.message, userId: payload.user._id, errorType: ERROR_LOGS_TYPES.SERVER_FAILED, stackTrace: err.stack });
			}

			await saveSingleNotification({
				userId: payload.user._id,
				title: NOTIFICATION_CONTENT.AI_GENERATION_FAILED.TITLE,
				body: NOTIFICATION_CONTENT.AI_GENERATION_FAILED.BODY,
				type: IN_APP_NOTIFICATION_TYPE.AI_GENERATION_FAILED,
				deviceToken: payload.user.deviceToken,
				senderId: payload.user._id,
				data: { fitId: result._id.toString() }
			});

			throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.AI_IMAGE_GENERATION_FAILED, ERROR_TYPES.INTERNAL_SERVER_ERROR, result);
		}
	}

	if (!output.length) {
		await dbService.create(errorLogsModel, { errorCode: ERROR_LOGS_TYPES.AI_IMAGE_GENERATION_FAILED, message: RESPONSE_MESSAGES.AI_IMAGE_GENERATION_FAILED, userId: payload.user._id, errorType: ERROR_LOGS_TYPES.AI_IMAGE_GENERATION_FAILED });
		const result = await dbService.create(fitModel, { clothPath, userPath, userId: payload.user._id, profileId: _id, status: false, errorCode: GENERATION_ERROR_CODES.IMAGE_NOT_SUITABLE });

		await saveSingleNotification({
			userId: payload.user._id,
			title: NOTIFICATION_CONTENT.AI_GENERATION_FAILED.TITLE,
			body: NOTIFICATION_CONTENT.AI_GENERATION_FAILED.BODY,
			type: IN_APP_NOTIFICATION_TYPE.AI_GENERATION_FAILED,
			deviceToken: payload.user.deviceToken,
			senderId: payload.user._id,
			data: { fitId: result._id.toString() }
		});

		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.AI_IMAGE_GENERATION_FAILED, ERROR_TYPES.BAD_REQUEST, result);
	}

	const updationPayload: any = {};
	if (output.length === 1) {
		updationPayload['modelPrefered'] = output[0].model;
		updationPayload['result'] = output[0].result;
	}

	const aiImage = await dbService.create(fitModel, { clothPath, userPath, ...updationPayload, userId: payload.user._id, profileId: _id, status: true, output, category });
	const data = aiImage.toObject();

	data.clothPath = generateCompleteFileUrl(data.clothPath);
	data.userPath = generateCompleteFileUrl(data.userPath);

	if (data.result) {
		data.result = generateCompleteFileUrl(data.result);
	}
	// save output in gallery

	data.galleryUpload = await dbService.insertMany(
		userGalleryModel,
		data.output.map((item: any) => ({ userId: payload.user._id, filePath: item.result, scanProfileId: _id, name: 'Ai gernerated image', type: UPLOAD_FILE_TYPE.AI_GENERATED_IMAGE }))
	);

	if (data.output.length) {
		data.output = data.output.map((item: any) => {
			if (item.result) item.result = generateCompleteFileUrl(item.result);
			return item;
		});
	}

	await saveSingleNotification({
		userId: payload.user._id,
		title: NOTIFICATION_CONTENT.AI_GENERATION_SUCCESS.TITLE,
		body: NOTIFICATION_CONTENT.AI_GENERATION_SUCCESS.BODY,
		type: IN_APP_NOTIFICATION_TYPE.AI_GENERATION_SUCCESS,
		deviceToken: payload.user.deviceToken,
		senderId: payload.user._id,
		data: { fitId: data._id.toString() }
	});

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.AI_IMAGE_GENERATED_SUCCESSFULLY, data);
};

/**
 * Fetches the fit history for a user, optionally filtered by a specific profile ID.
 * @param payload
 * @returns
 */
export const getFitHistory = async (payload: any) => {
	const { _id, category } = payload;

	const data = (
		await dbService.aggregate(fitModel, [
			{
				$match: {
					userId: payload.user._id,
					isDeleted: { $ne: true },
					...(_id ? { profileId: _id } : {}),
					...(category ? { category: category } : {})
				}
			},
			{
				$sort: { createdAt: -1 }
			},
			{
				$facet: {
					data: [
						{ $skip: payload.skip },
						{ $limit: payload.limit },
						{ $addFields: { result: generateCompleteFileUrlAggregate('$result') } },
						{
							$addFields: {
								clothPath: generateCompleteFileUrlAggregate('$clothPath'),
								userPath: generateCompleteFileUrlAggregate('$userPath'),
								output: { $map: { input: '$output', as: 'item', in: { result: generateCompleteFileUrlAggregate('$$item.result'), model: '$$item.model' } } }
							}
						}
					],
					total: [ { $count: 'total' } ]
				}
			}
		])
	)[0];

	const totalCount = data.total.length ? data.total[0].total : 0;
	// if (_id && !totalCount) {
	// 	throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.PROFILE_DOES_NOT_EXIST, ERROR_TYPES.DATA_NOT_FOUND);
	// }

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, { items: data.data, totalCount });
};

/**
 * Regenerates a fit for a user by attempting to generate an AI-based image again.
 * @param payload
 * @returns
 */
export const regenerateFit = async (payload: any) => {
	const { _id } = payload;

	const fitData = await dbService.findOne(fitModel, { _id, userId: payload.user._id, isDeleted: { $ne: true } });
	if (!fitData) {
		throw createErrorResponse(payload?.user?.languagePreference, ERROR_TYPES.DATA_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}

	if (fitData?.status) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.REQUEST_ALREADY_FULLFILLED, ERROR_TYPES.BAD_REQUEST);
	}

	if (fitData?.errorCode === GENERATION_ERROR_CODES.IMAGE_NOT_SUITABLE) {
		if (!payload.clothPath && !payload.userPath) {
			throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.CLOTH_IMAGE_AND_USER_IMAGE_IS_REQUIRED, ERROR_TYPES.BAD_REQUEST);
		}

		fitData.clothPath = payload.clothPath;
		fitData.userPath = payload.userPath;
	}
	const { clothPath, userPath, category } = fitData;

	const clothPathUrl = generateCompleteFileUrl(clothPath);
	const userPathUrl = generateCompleteFileUrl(userPath);

	// const aiSettingFitdit = await dbService.findOne(aiSettingsModel, { type: AI_SETTINGS_TYPE.fitditAI });
	// let aiUrl = aiSettingFitdit.url || config.AI_BASE_URL;

	// try {
	// 	const pingRes = await checkPing(config.AI_BASE_URL);
	// 	if (pingRes.status !== 200) {
	// 		aiUrl = config.AI_BASE_URL_LOCAL || aiSettingFitdit.url || config.AI_BASE_URL;
	// 	}
	// } catch {
	// 	aiUrl = config.AI_BASE_URL_LOCAL || aiSettingFitdit.url || config.AI_BASE_URL;
	// }

	try {
		const generatedImage = await generateAiImageByLeffa(userPathUrl, clothPathUrl, payload.user._id, category);
		// if (generatedImage.status !== 200) {
		// 	generatedImage = await generateAiImage(userPathUrl, clothPathUrl, process.env.AI_BASE_URL_LOCAL, payload.user._id, category);
		// }

		if (!generatedImage || !generatedImage?.data || !generatedImage?.data?.result) {
			throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.AI_IMAGE_GENERATION_FAILED, ERROR_TYPES.INTERNAL_SERVER_ERROR);
		}

		const result = await dbService.findOneAndUpdate(
			fitModel,
			{ _id },
			{
				$set: {
					clothPath,
					userPath,
					result: generatedImage?.data?.result,
					userId: payload.user._id,
					profileId: _id,
					status: true,
					modelPrefered: AI_MODEL.fitdit,
					output: [
						{
							result: generatedImage?.data?.result,
							model: AI_MODEL.leffa
						}
					]
				},
				$inc: { retryCount: 1 },
				$unset: { errorCode: 1 }
			},
			{ new: true }
		);

		if (result.result) {
			result.result = generateCompleteFileUrl(result.result);
		}

		// save output in gallery

		result.galleryUpload = await dbService.insertMany(
			userGalleryModel,
			result.output.map((item: any) => ({ userId: payload.user._id, filePath: item.result, scanProfileId: _id, name: 'Ai gernerated image', type: UPLOAD_FILE_TYPE.AI_GENERATED_IMAGE }))
		);

		if (result.output.length) {
			result.output = result.output.map((item: any) => {
				if (item.result) {
					item.result = generateCompleteFileUrl(item.result);
				}
				return item;
			});
		}
		await saveSingleNotification({
			userId: payload.user._id,
			title: NOTIFICATION_CONTENT.AI_GENERATION_SUCCESS.TITLE,
			body: NOTIFICATION_CONTENT.AI_GENERATION_SUCCESS.BODY,
			type: IN_APP_NOTIFICATION_TYPE.AI_GENERATION_SUCCESS,
			deviceToken: payload.user.deviceToken,
			senderId: payload.user._id,
			data: { fitId: result._id.toString() }
		});

		return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.AI_IMAGE_GENERATED_SUCCESSFULLY, result);
	} catch (err: any) {
		console.log(err);
		let result;
		if ((err instanceof Error && err.message.includes('timeout')) || err.response.status === 524) {
			result = await dbService.findOneAndUpdate(fitModel, { _id }, { $set: { clothPath, userPath, userId: payload.user._id, profileId: _id, status: false, errorCode: GENERATION_ERROR_CODES.REQUEST_TIMED_OUT, category }, $inc: { retryCount: 1 } });
			await dbService.create(errorLogsModel, { message: err.message, userId: payload.user._id, errorType: ERROR_LOGS_TYPES.REQUEST_TIMED_OUT, stackTrace: err.stack });
		} else {
			result = await dbService.findOneAndUpdate(fitModel, { _id }, { $set: { clothPath, userPath, userId: payload.user._id, profileId: _id, status: false, errorCode: GENERATION_ERROR_CODES.SERVER_FAILED, category }, $inc: { retryCount: 1 } });
			await dbService.create(errorLogsModel, { message: err.message, userId: payload.user._id, errorType: ERROR_LOGS_TYPES.SERVER_FAILED, stackTrace: err.stack });
		}
		await saveSingleNotification({
			userId: payload.user._id,
			title: NOTIFICATION_CONTENT.AI_GENERATION_FAILED.TITLE,
			body: NOTIFICATION_CONTENT.AI_GENERATION_FAILED.BODY,
			type: IN_APP_NOTIFICATION_TYPE.AI_GENERATION_FAILED,
			deviceToken: payload.user.deviceToken,
			senderId: payload.user._id,
			data: { fitId: result._id.toString() }
		});
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.AI_IMAGE_GENERATION_FAILED, ERROR_TYPES.INTERNAL_SERVER_ERROR, result);
	}
};

/**
 * Soft deletes a fit record for the given user ID and fit ID.
 * @param payload - an object containing the fit ID and user ID.
 * @returns - a success response if the fit record is found and soft deleted, otherwise an error response is thrown.
 */
export const deleteFit = async (payload: any) => {
	const { _id } = payload;

	const deletedUser = await dbService.findOneAndUpdate(fitModel, { _id, userId: payload.user._id, isDeleted: { $ne: true } }, { $set: { isDeleted: true } });
	if (!deletedUser) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.SUCCESS);
};

/**
 * Updates the preferred AI model for a fit record and sets the corresponding result.
 * @param payload
 * @returns
 */
export const updatePreferedModel = async (payload: any) => {
	const { _id, modelPrefered } = payload;

	const outputQuery = {
		[`output.${modelPrefered - 1}.result`]: { $exists: true }
	};

	const result = await dbService.findOneAndUpdate(fitModel, { _id, userId: payload.user._id, status: true, ...outputQuery, result: { $exists: false } }, [ { $set: { result: { $arrayElemAt: [ '$output.result', modelPrefered - 1 ] }, modelPrefered } } ], { new: true });

	if (!result) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}

	const data = result.toObject();

	if (data.result) {
		data.result = generateCompleteFileUrl(data.result);
	}

	if (data.output.length) {
		data.output = data.output.map((item: any) => {
			if (item.result) {
				item.result = generateCompleteFileUrl(item.result);
			}
			return item;
		});
	}

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.RECORD_UPDATED_SUCCESSFULLY, data);
};
