import config from '../config';
import wardrobeModel from '../models/wardrobeModel';
import dbService from '../services/databaseService';
import { generateCompleteFileUrl, generateCompleteFileUrlAggregate } from '../utils/utils';
import { uploadFile } from '../services/fileUploadService';
import { createErrorResponse, createSuccessResponse } from '../commons/responseHelpers';
import { ERROR_TYPES, RESPONSE_MESSAGES } from '../commons/constants';
import closetModel from '../models/closetModel';
import { openAiGarmentAnalysis, openAiSimilarTypes } from '../services/openaiService';

/**
 * Uploads a file to the user's wardrobe and stores related clothing details.
 * @param payload
 * @returns
 */
export const uploadToWardrobe = async (payload: any) => {
	const file = payload.file;
	const userId = payload.user._id;

	if (!Object.values(file)?.length) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.FILE_NOT_FOUND, ERROR_TYPES.BAD_REQUEST);
	}
	let closet;
	if (payload.closetId) {
		closet = await dbService.findOne(closetModel, { _id: payload.closetId, userId, isDeleted: { $ne: true } });
		if (!closet) {
			throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.CLOSET_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
		}
	} else if (!payload.closetId && payload.closetName) {
		closet = await dbService.findOne(closetModel, { name: payload.closetName, userId, isDeleted: { $ne: true } });
		if (!closet) {
			closet = await dbService.create(closetModel, { name: payload.closetName, userId });
		}
	}
	const [ openAiResponse, fileData ]: any = await Promise.all([ openAiGarmentAnalysis(payload), uploadFile({ ...payload, file, pathName: payload.pathName }) ]);
	if (!fileData?.filePath) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.FILE_UPLOAD_FAILED, ERROR_TYPES.INTERNAL_SERVER_ERROR);
	}

	const data = await wardrobeModel.create({ name: file.originalname, userId, filePath: fileData.filePath, closetId: closet?._id, ...openAiResponse });
	const result = data.toObject();
	result.fileUrl = generateCompleteFileUrl(result.filePath);

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.FILE_UPLOADED_SUCCESSFULLY, { data: { ...openAiResponse, ...result } });
};

/**
 * Retrieves a user's wardrobe items from the database.
 * @param payload
 * @returns
 */
export const getUserWardrobe = async (payload: any) => {
	const { _id, closetId, search, isFavourite, category, color, material, season, occasion, wearTime, style, weatherSuitability, pattern } = payload;
	const matchCriteria: any = {
		userId: payload.user._id,
		isDeleted: { $ne: true },
		...(_id ? { _id } : {}),
		...(closetId ? { closetId } : { closetId: { $exists: true } }),
		...(isFavourite ? { isFavourite } : {}),
		...(category ? { category } : {}),
		...(color ? { color } : {}),
		...(material ? { material } : {}),
		...(season ? { season } : {}),
		...(occasion ? { occasion } : {}),
		...(wearTime ? { wearTime } : {}),
		...(style ? { style } : {}),
		...(weatherSuitability ? { weatherSuitability } : {}),
		...(pattern ? { pattern } : {})
	};

	if (search) {
		const searchQuery = { $regex: payload.search, $options: 'i' };
		matchCriteria.$or = [ { name: searchQuery }, { note: searchQuery }, { season: searchQuery }, { weatherSuitability: searchQuery }, { occasion: searchQuery }, { wearTime: searchQuery }, { style: searchQuery }, { category: searchQuery } ];
	}
	const data = (
		await wardrobeModel.aggregate([
			{
				$match: matchCriteria
			},
			{
				$facet: {
					data: [ { $skip: payload.skip }, { $limit: payload.limit }, { $addFields: { fileUrl: generateCompleteFileUrlAggregate('$filePath') } } ],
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
export const deleteWardrobeContent = async (payload: any) => {
	const { _id } = payload;

	const data = await wardrobeModel.findOneAndUpdate({ _id, userId: payload.user._id, isDeleted: { $ne: true } }, { isDeleted: true }, { new: true });
	if (!data) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.FILE_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.FILE_DELETED_SUCCESSFULLY);
};

/**
 * Updates a user's wardrobe item from the database.
 * @param payload
 * @returns
 */
export const updateWardrobe = async (payload: any) => {
	const { _id, closetId } = payload;

	let closet;
	if (closetId) {
		closet = await dbService.findOne(closetModel, { _id: closetId, userId: payload.user._id, isDeleted: { $ne: true } });
		if (!closet) {
			throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.CLOSET_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
		}
	} else if (!closetId && payload.type) {
		closet = await dbService.findOne(closetModel, { name: payload.type, userId: payload.user._id, isDeleted: { $ne: true } });
		if (!closet) {
			closet = await dbService.create(closetModel, { name: payload.type, userId: payload.user._id });
		}
	}
	const data = await dbService.findOneAndUpdate(wardrobeModel, { _id, userId: payload.user._id, isDeleted: { $ne: true } }, { ...payload, closetId: closet?._id }, { new: true });

	if (!data) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.FILE_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}

	data.fileUrl = generateCompleteFileUrl(data.filePath);

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.SUCCESS, { data });
};

/**
 * Fetches the list of types for the given wardrobe file.
 * @param {object} payload - Contains the wardrobe file id.
 * @returns {object} - Success response with the list of types.
 */
export const getWardrobeTypes = async (payload: any) => {
	const data = await openAiSimilarTypes(payload);

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, { items: Array.isArray(data) ? data : [] });
};
