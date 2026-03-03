import dbService from './databaseService';
import userModel from '../models/userModel';
import notificationModel from '../models/notificationModel';
import { USER_VALIDATION_CHECK_WITH_ROLE } from '../commons/constants';
import { parseTemplate, sendPushNotification, sendPushNotificationToMultipleDevices } from '../utils/utils';

/**
 * Saves a single notification to the database.
 * @param {Object} payload notification payload
 * @returns {Promise} resolved with the saved notification document
 */
export const saveSingleNotification = async (payload: any) => {
	try {
		payload.title = parseTemplate(payload.title, payload.replacementArray);
		payload.body = parseTemplate(payload.body, payload.replacementArray);
		const notification = await dbService.create(notificationModel, payload);
		await sendPushNotification(payload.deviceToken, payload.title, payload.body, {
			type: payload?.type?.toString(),
			...(payload.postId ? { postId: payload.postId.toString() } : {}),
			...(payload.roomId ? { postId: payload.roomId.toString() } : {}),
			...(payload.commentId ? { commentId: payload.commentId.toString() } : {}),
			...(payload?.senderId ? { senderId: payload?.senderId?.toString() } : {}),
			...payload.data
		});
		return notification;
	} catch (error) {
		console.log(error);
	}
};

/**
 * Saves multiple notifications to the database and sends push notification to the users.
 * @param payload
 * @returns
 */
export const saveMultipleNotification = async (payload: any) => {
	try {
		payload.title = parseTemplate(payload.title, payload.replacementArray);
		payload.body = parseTemplate(payload.body, payload.replacementArray);
		const listUsers = await dbService.find(userModel, { _id: { $in: payload.users }, ...USER_VALIDATION_CHECK_WITH_ROLE });
		delete payload.users;
		const insertData = listUsers.map((user: any) => {
			return {
				userId: user._id,
				deviceToken: user.deviceToken,
				...payload
			};
		});
		const notification = await dbService.insertMany(notificationModel, insertData);
		await sendPushNotificationToMultipleDevices(
			insertData?.map((item: any) => item.deviceToken),
			payload.title,
			payload.body,
			{
				...(payload?.senderId ? { senderId: payload?.senderId?.toString() } : {}),
				type: payload?.type?.toString(),
				...payload.data
			}
		);
		return notification;
	} catch (error) {
		console.log(error);
	}
};
