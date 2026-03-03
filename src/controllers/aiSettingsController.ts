import { LANGUAGE, RESPONSE_MESSAGES } from '../commons/constants';
import { createSuccessResponse } from '../commons/responseHelpers';
import AISettingsModel from '../models/aiSettingsModel';
import dbService from '../services/databaseService';

/**
 * Updates or creates an AI setting for a given type.
 * @param payload
 * @returns
 */
export const updateAISettings = async (payload: any) => {
	const { url, type } = payload;

	const aiSetting = await dbService.findOneAndUpdate(AISettingsModel, { type }, { $set: { url } }, { new: true, upsert: true });

	return createSuccessResponse(LANGUAGE.ENGLISH, RESPONSE_MESSAGES.SUCCESS, { data: aiSetting });
};
