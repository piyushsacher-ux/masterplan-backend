import cron from 'node-cron';
import userModel from '../models/userModel';
import dbService from '../services/databaseService';
import { sendPushNotification } from '../utils/utils';
import pushNotificationModel from '../models/pushNotificationModel';
import { NOTIFICATION_STATUS, NOTIFICATION_TYPE } from '../commons/constants';
import pushNotificationStatsModel from '../models/pushNotificationStatsModel';

function parseNotificationDate(notification: any) {
	const { day, date, month, year, time } = notification.date || {};
	if (!time) return null;

	const [ hours, minutes ] = time.split(':').map(Number);
	const now = new Date();

	// Check if "day" is provided and today is not that day (0 = Sunday ... 6 = Saturday)
	if (typeof day === 'number' && now.getDay() !== day) {
		return null; // Skip this notification for today
	}

	return new Date(year ?? now.getFullYear(), month ?? now.getMonth(), date ?? now.getDate(), hours, minutes);
}

async function sendNotification(notification: any) {
	const now = new Date();

	const targetTime = parseNotificationDate(notification);
	if (!targetTime) return;

	if (now.getFullYear() === targetTime.getFullYear() && now.getMonth() === targetTime.getMonth() && now.getDate() === targetTime.getDate() && now.getHours() === targetTime.getHours() && now.getMinutes() === targetTime.getMinutes()) {
		const users = await dbService.find(userModel, { _id: { $in: notification.userIds } }, { deviceToken: 1 });
		const deviceTokens: any = users.map((user: any) => user.deviceToken);

		const promises = deviceTokens.map((deviceToken: any) => sendPushNotification(deviceToken, notification.title, notification.body));
		const data = await Promise.allSettled(promises);

		let successCount = 0,
			failureCount = 0;

		const successUserIds: any = [];
		const failureUserIds: any = [];

		data.forEach((item, index) => {
			if (item.status === 'fulfilled') {
				successUserIds.push(users[index]._id);
				successCount++;
			} else {
				failureUserIds.push(users[index]._id);
				failureCount++;
			}
		});

		await dbService.create(pushNotificationStatsModel, { notificationId: notification._id, successCount, failureCount, successUserIds, failureUserIds });

		if (notification.type === NOTIFICATION_TYPE.ONE_TIME) {
			await dbService.findOneAndUpdate(pushNotificationModel, { _id: notification._id }, { $set: { status: NOTIFICATION_STATUS.INACTIVE } });
		}
	}
}

export function startNotificationCron() {
	cron.schedule('*/1 * * * *', async () => {
		try {
			const notifications = await dbService.find(pushNotificationModel, {
				isDeleted: { $ne: true },
				status: NOTIFICATION_STATUS.ACTIVE,
				$expr: {
					$or: [ { $and: [ { $ifNull: [ '$startDate', false ] }, { $ifNull: [ '$endDate', false ] }, { $lte: [ '$startDate', new Date() ] }, { $gte: [ '$endDate', new Date() ] } ] }, { $and: [ { $not: '$startDate' }, { $not: '$endDate' } ] } ]
				}
			});

			for (const notification of notifications) {
				sendNotification(notification); // no `await` to avoid blocking
				await new Promise((resolve) => setImmediate(resolve)); // Yield to event loop
			}
		} catch (error) {
			console.error('Notification Cron Error:', error);
		}
	});

	cron.schedule('*/5 * * * *', async () => {
		try {
			const notifications = await dbService.find(pushNotificationModel, {
				isDeleted: { $ne: true },
				status: NOTIFICATION_STATUS.ACTIVE,
				$expr: {
					$or: [ { $and: [ { $ifNull: [ '$startDate', false ] }, { $lte: [ '$startDate', new Date() ] } ] }, { $not: { $ifNull: [ '$startDate', false ] } } ]
				}
			});

			const notificationIds = notifications.map((notification) => notification._id);

			await dbService.updateMany(pushNotificationModel, { _id: { $in: notificationIds } }, { $set: { status: NOTIFICATION_STATUS.INACTIVE } });
		} catch (error) {
			console.error('Notification Cron Error:', error);
		}
	});
}
