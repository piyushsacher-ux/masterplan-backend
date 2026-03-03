import mongoose, { Schema } from 'mongoose';

const LikeSchema: Schema = new Schema(
	{
		userId: { type: mongoose.Types.ObjectId, ref: 'users', required: true }, // liked by
		postId: { type: mongoose.Types.ObjectId, ref: 'posts', required: true }, // liked to
		commentId: { type: mongoose.Types.ObjectId, ref: 'comments' }
	},
	{
		timestamps: true,
		versionKey: false,
		collection: 'likes'
	}
);

export default mongoose.model<any>('likes', LikeSchema);
