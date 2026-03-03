import mongoose, { Schema } from 'mongoose';

const ViewSchema: Schema = new Schema(
	{
		userId: { type: mongoose.Types.ObjectId, ref: 'users', required: true }, // viwed by
		postId: { type: mongoose.Types.ObjectId, ref: 'posts', required: true }, // viwed post
		isShared: { type: Boolean } // indicates if the post was shared
	},
	{
		timestamps: true,
		versionKey: false,
		collection: 'views'
	}
);

export default mongoose.model<any>('views', ViewSchema);
