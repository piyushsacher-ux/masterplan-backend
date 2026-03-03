import mongoose, { Schema } from 'mongoose';
import { NOTIFICATION_TYPE, NOTIFICATION_STATUS } from '../commons/constants';

const PushNotificationSchema: Schema = new Schema(
	{
		userIds: [ { type: Schema.Types.ObjectId, ref: 'user' } ],
		referenceNotificationId: { type: Schema.Types.ObjectId, ref: 'pushNotification' },
		title: { type: String, required: true },
		body: { type: String, required: true },
		type: { type: Number, enum: Object.values(NOTIFICATION_TYPE), required: true }, // e.g., 'follow', 'like', 'comment', 'system'
		image: { type: String },
		startDate: { type: Date },
		endDate: { type: Date },
		date: {
			day: { type: Number },
			date: { type: Number },
			month: { type: Number },
			year: { type: Number },
			time: { type: String }
		},
		isDeleted: { type: Boolean, default: false },
		status: { type: Number, enum: Object.values(NOTIFICATION_STATUS), default: NOTIFICATION_STATUS.ACTIVE }
	},
	{
		timestamps: true,
		versionKey: false,
		collection: 'pushNotifications'
	}
);

// Indexes for better query performance
PushNotificationSchema.index({ type: 1 });

export default mongoose.model<any>('pushNotification', PushNotificationSchema);
