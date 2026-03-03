'use strict';

import axios from 'axios';
import { decryptJWTToken, generateCompleteFileUrlWithOutToken } from '../utils/utils';
import { uploadFile } from '../services/fileUploadService';
import { createErrorResponse, createSuccessResponse } from '../commons/responseHelpers';
import { ERROR_TYPES, LANGUAGE, RESPONSE_MESSAGES, UPLOAD_FILE_TYPE } from '../commons/constants';

/**
 * Function to upload file.
 * @param {*} payload
 * @returns
 */
export const uploadSingleFile = async (payload: any) => {
	if (!Object.values(payload.file)?.length) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.FILE_NOT_FOUND, ERROR_TYPES.BAD_REQUEST);
	}

	switch (payload.type) {
	case UPLOAD_FILE_TYPE.USER_SCAN_PROFILE:
		if (!payload.file.mimetype || !(payload.file.mimetype.startsWith('image/') || payload.file.mimetype.startsWith('video/'))) {
			throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.INVALID_FILE_TYPE, ERROR_TYPES.BAD_REQUEST);
		}
		break;
	case UPLOAD_FILE_TYPE.USER_GARMENTS:
		if (!payload.file?.mimetype || !payload.file?.mimetype.includes('image')) {
			throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.INVALID_FILE_TYPE, ERROR_TYPES.BAD_REQUEST);
		}
		break;
	}

	const filePath = await uploadFile(payload);

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.FILE_UPLOADED_SUCCESSFULLY, filePath);
};

/**
 * Function to upload file array.
 * @param {*} payload
 * @returns
 */
export const uploadManyFiles = async (payload: any) => {
	const files = [];

	if (!payload.files?.length) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.FILE_NOT_FOUND, ERROR_TYPES.BAD_REQUEST);
	}

	for (let count = 0; count < payload.files.length; count++) {
		const filePath = await uploadFile({ ...payload, file: payload.files[count], type: payload.type, pathName: payload.pathName });
		files.push(filePath);
	}

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.FILE_UPLOADED_SUCCESSFULLY, { files });
};

/**
 * Returns a secured file based on the given secured token.
 * @param {object} payload - request and response objects.
 * @returns
 */
export const getSecuredFile = async (payload: any) => {
	const { request, response } = payload;

	if (!request.payload.securedToken) {
		return response.status(400).json({ error: 'Missing required "key" query parameter.' });
	}

	try {
		decryptJWTToken(request.payload.securedToken);
	} catch (error) {
		return response.status(400).json({ error: 'Invalid token.' });
	}

	const imageUrl: any = generateCompleteFileUrlWithOutToken(request.params[0]);

	try {
		// Pass through the Range header from the request (critical for AVPlayer)
		const axiosResponse = await axios.get(imageUrl, {
			responseType: 'stream',
			headers: {
				Range: request.headers.range // Pass original Range header
			},
			validateStatus: () => true // Allow non-2xx responses like 206
		});

		// Set response status to match what S3 returned (e.g., 206 or 200)
		response.status(axiosResponse.status);

		// Forward important headers
		const headersToForward = [ 'content-type', 'content-length', 'accept-ranges', 'content-range', 'content-disposition', 'cache-control', 'last-modified' ];
		headersToForward.forEach((h) => {
			if (axiosResponse.headers[h]) {
				response.setHeader(h, axiosResponse.headers[h]);
			}
		});

		// Pipe stream to client (AVPlayer)
		axiosResponse.data.pipe(response);
	} catch (e) {
		throw createErrorResponse(LANGUAGE.ENGLISH, RESPONSE_MESSAGES.INTERNAL_SERVER_ERROR, ERROR_TYPES.INTERNAL_SERVER_ERROR);
	}
};
