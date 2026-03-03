import mongoose, { Schema } from 'mongoose';
import { CHAT_TYPE, SOCKET_ROOM_USER_STATUS } from '../commons/constants';

const conversationRoomSchema = new Schema(
	{
		groupName: { type: String },
		groupImage: { type: String },
		type: { type: Number, enum: Object.values(CHAT_TYPE), required: true },
		members: {
			type: [
				{
					_id: false,
					status: { type: Number, enum: Object.values(SOCKET_ROOM_USER_STATUS) },
					userId: { type: Schema.Types.ObjectId, ref: 'users' },
					unreadCount: { type: Number }
				}
			],
			default: undefined
		},
		isDeleted: { type: Boolean },
		createdBy: { type: Schema.Types.ObjectId, ref: 'users' }
	},
	{ timestamps: true, versionKey: false, collection: 'conversationRooms' }
);

export default mongoose.model<any>('conversationRooms', conversationRoomSchema);
