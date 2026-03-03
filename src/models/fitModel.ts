import mongoose, { Schema } from 'mongoose';
import { AI_GERATION_CATEGORIES, AI_MODEL, GENERATION_ERROR_CODES } from '../commons/constants';

const schema: Schema = new Schema(
	{
		clothPath: { type: String, required: true },
		userPath: { type: String, required: true },
		result: { type: String, required: false },
		modelPrefered: { type: Number, enum: Object.values(AI_MODEL) },
		output: {
			type: [
				{
					type: {
						_id: false,
						result: { type: String, required: false },
						model: { type: Number, enum: Object.values(AI_MODEL) }
					}
				}
			]
		},
		userId: { type: mongoose.Types.ObjectId, ref: 'users', required: true, index: true },
		profileId: { type: mongoose.Types.ObjectId, ref: 'scans', required: true, index: true },
		status: { type: Boolean, default: true },
		retryCount: { type: Number, default: 0 },
		errorCode: { type: Number, enum: Object.values(GENERATION_ERROR_CODES), min: 1, max: 3, required: false },
		category: { type: Number, enum: Object.values(AI_GERATION_CATEGORIES) },
		isDeleted: { type: Boolean }
	},
	{
		timestamps: true,
		versionKey: false,
		collection: 'fitHistory'
	}
);

export default mongoose.model<any>('fitHistoryModel', schema);
