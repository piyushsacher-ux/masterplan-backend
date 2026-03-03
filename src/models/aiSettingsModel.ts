import mongoose, { Schema } from 'mongoose';
import { AI_SETTINGS_TYPE } from '../commons/constants';

const AISettingsSchema: Schema = new Schema(
	{
		url: { type: String, required: true },
		type: { type: Number, enum: Object.values(AI_SETTINGS_TYPE), required: true }
	},
	{
		timestamps: false,
		versionKey: false,
		collection: 'aiSettings'
	}
);

export default mongoose.model<any>('aiSettings', AISettingsSchema);
