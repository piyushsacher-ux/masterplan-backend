import mongoose, { Schema } from 'mongoose';
import { USER_REPORT_CATEGORIES } from '../commons/constants';

const ReportSchema: Schema = new Schema(
	{
		by: { type: mongoose.Types.ObjectId, ref: 'users', required: true, index: true }, // report by
		to: { type: mongoose.Types.ObjectId, ref: 'users', required: true, index: true }, // report to
		description: { type: String, required: true },
		category: { type: Number, enum: Object.values(USER_REPORT_CATEGORIES), required: true }
	},
	{
		timestamps: true,
		versionKey: false,
		collection: 'reports'
	}
);

export default mongoose.model<any>('reports', ReportSchema);
