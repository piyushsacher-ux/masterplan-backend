import * as secretService from '../services/secretService';
import { createSuccessResponse, createErrorResponse } from '../commons/responseHelpers';
import { RESPONSE_MESSAGES, ERROR_TYPES } from '../commons/constants';

/**
 * Controller to generate a key using the service layer.
 * @param payload 
 */
export const generateKey = async (payload: any) => {
    try {
        const { clientId, projectName, requestApiKey } = payload;

        if (!clientId || !projectName || !requestApiKey) {
            throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.INVALID_REQUEST, ERROR_TYPES.BAD_REQUEST);
        }

        // Call the SERVICE layer
        const internalToken = await secretService.generateAndSaveToken(clientId, projectName, requestApiKey);

        return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.SUCCESS, { internalToken });
    } catch (error: any) {
        throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.INTERNAL_SERVER_ERROR, ERROR_TYPES.INTERNAL_SERVER_ERROR);
    }
};

/**
 * Controller to retrieve data using a hash/token.
 * @param payload 
 */
export const getSecret = async (payload: any) => {
    try {
        const { hash } = payload;

        // Call the SERVICE layer
        const originalData: any = await secretService.verifyAndRetrieveToken(hash);

        if (!originalData) {
            throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
        }

        return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.SUCCESS, originalData);
    } catch (error: any) {
        if (error.statusCode) throw error;
        throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.INVALID_TOKEN, ERROR_TYPES.UNAUTHORIZED);
    }
};
