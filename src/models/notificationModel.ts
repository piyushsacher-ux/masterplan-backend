import mongoose, { Schema } from 'mongoose';
import { IN_APP_NOTIFICATION_TYPE } from '../commons/constants';

const NotificationSchema: Schema = new Schema(
	{
		userId: { type: Schema.Types.ObjectId, ref: 'user', required: true },
		deviceToken: { type: String },
		title: { type: String, required: true },
		body: { type: String, required: true },
		type: { type: Number, enum: Object.values(IN_APP_NOTIFICATION_TYPE), required: true }, // e.g., 'follow', 'like', 'comment', 'system'
		icon: { type: String },
		isDeleted: { type: Boolean, default: false },
		url: { type: String },
		senderId: { type: Schema.Types.ObjectId, ref: 'users' },
		postId: { type: Schema.Types.ObjectId, ref: 'posts' },
		read: { type: Boolean, default: false },
		roomId: { type: Schema.Types.ObjectId, ref: 'conversationRooms' },
		commentId: { type: Schema.Types.ObjectId, ref: 'comments' }
	},
	{
		timestamps: true,
		versionKey: false,
		collection: 'notifications'
	}
);

export default mongoose.model<any>('notifications', NotificationSchema);
