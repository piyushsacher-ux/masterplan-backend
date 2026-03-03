import mongoose, { Schema } from 'mongoose';

const PushNotificationStatsSchema: Schema = new Schema(
	{
		notificationId: { type: Schema.Types.ObjectId, ref: 'pushNotification' },
		successCount: { type: Number, default: 0 },
		failureCount: { type: Number, default: 0 },
		successUserIds: { type: [ Schema.Types.ObjectId ], ref: 'user' },
		failureUserIds: { type: [ Schema.Types.ObjectId ], ref: 'user' }
	},
	{
		timestamps: true,
		versionKey: false,
		collection: 'pushNotificationStats'
	}
);

// Indexes for better query performance
PushNotificationStatsSchema.index({ type: 1 });

export default mongoose.model<any>('pushNotificationStats', PushNotificationStatsSchema);
