import mongoose, { Schema } from 'mongoose';

const SearchSchema: Schema = new Schema(
	{
		searchBy: { type: mongoose.Types.ObjectId, ref: 'users', required: true }, // liked by
		postId: { type: mongoose.Types.ObjectId, ref: 'posts' }, // liked to
		userId: { type: mongoose.Types.ObjectId, ref: 'users' },
		text: { type: String }, // search text,
		location: { type: String }, // search location
		hashTag: { type: String }, // search hashtags
		searchAt: { type: Date, default: Date.now }, // search date
		isDeleted: { type: Boolean } // soft delete flag
	},
	{
		timestamps: true,
		versionKey: false,
		collection: 'searches'
	}
);

export default mongoose.model<any>('searches', SearchSchema);
