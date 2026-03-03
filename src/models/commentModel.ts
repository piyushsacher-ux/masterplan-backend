import mongoose, { Schema } from 'mongoose';

const commentSchema = new Schema(
	{
		userId: { type: mongoose.Types.ObjectId, ref: 'users', required: true },
		taggedUserIds: [ { type: mongoose.Types.ObjectId, ref: 'users' } ],
		hashtags: [ String ],
		postId: { type: mongoose.Types.ObjectId, ref: 'feeds', required: true },
		content: { type: String, required: true },
		media: { type: String },
		isDeleted: { type: Boolean },
		commentId: { type: mongoose.Types.ObjectId, ref: 'comments' }
	},
	{ timestamps: true, versionKey: false, collection: 'comments' }
);

export default mongoose.model<any>('comments', commentSchema);
