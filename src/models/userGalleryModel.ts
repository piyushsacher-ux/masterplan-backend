import mongoose, { Schema } from 'mongoose';

const schema: Schema = new Schema(
	{
		name: { type: String, required: true },
		userId: { type: mongoose.Types.ObjectId, ref: 'users', required: true, index: true },
		filePath: { type: String, required: true },
		scanProfileId: { type: mongoose.Types.ObjectId, ref: 'scans', required: true, index: true },
		type: { type: Number, required: true }
	},
	{
		timestamps: true,
		versionKey: false,
		collection: 'userGallery'
	}
);

export default mongoose.model<any>('userGalleryModel', schema);
