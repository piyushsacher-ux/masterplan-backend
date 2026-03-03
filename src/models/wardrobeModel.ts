import mongoose, { Schema } from 'mongoose';
import { CLOTH_CATEGORIES } from '../commons/constants';

const wardrobeSchema: Schema = new Schema(
	{
		userId: { type: mongoose.Types.ObjectId, ref: 'users', required: true, index: true },
		filePath: { type: String, required: true },
		type: { type: String },
		category: { type: String, enum: CLOTH_CATEGORIES },
		gender: { type: String },
		color: { type: String },
		pattern: { type: String },
		material: { type: String },
		season: { type: String },
		weatherSuitability: { type: String },
		occasion: { type: String },
		wearTime: { type: String },
		style: { type: String },
		closetId: { type: mongoose.Types.ObjectId, ref: 'closet' },
		isDeleted: { type: Boolean },
		note: { type: String },
		name: { type: String },
		isFavourite: { type: Boolean }
	},
	{
		timestamps: true,
		versionKey: false,
		collection: 'wardrobe'
	}
);

export default mongoose.model<any>('wardrobeModel', wardrobeSchema);
