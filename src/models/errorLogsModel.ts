import mongoose, { Schema } from 'mongoose';
import { ERROR_LOGS_TYPES } from '../commons/constants';

const errorLogsSchema: Schema = new Schema(
	{
		message: { type: String, required: true },
		stackTrace: { type: String },
		userId: { type: mongoose.Types.ObjectId, ref: 'users' },
		errorType: { type: Number, required: true, enum: Object.values(ERROR_LOGS_TYPES) }
	},
	{
		timestamps: true,
		versionKey: false,
		collection: 'errorLogs'
	}
);

export default mongoose.model<any>('errorLogs', errorLogsSchema);
