import mongoose, { Schema } from 'mongoose';
import { MESSAGE_TYPES } from '../commons/constants';

const conversationSchema = new Schema(
	{
		roomId: { type: Schema.Types.ObjectId, ref: 'conversationRooms' },
		replyMessageId: { type: Schema.Types.ObjectId, ref: 'conversations' },
		message: { type: String },
		senderId: { type: Schema.Types.ObjectId, ref: 'users' },
		fileName: { type: String },
		fileUrl: { type: String },
		messageType: { type: Number, enum: Object.values(MESSAGE_TYPES), default: MESSAGE_TYPES.TEXT },
		seenBy: {
			type: [
				{
					_id: false,
					userId: { type: Schema.Types.ObjectId, ref: 'users' },
					seenAt: { type: Date }
				}
			]
		},
		deletedBy: { type: [ { type: Schema.Types.ObjectId, ref: 'users' } ], default: undefined }
	},
	{ timestamps: true, versionKey: false, collection: 'conversations' }
);

export default mongoose.model<any>('conversations', conversationSchema);
