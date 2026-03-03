import mongoose, { Schema } from 'mongoose';

const BlockSchema: Schema = new Schema(
	{
		by: { type: mongoose.Types.ObjectId, ref: 'users', required: true, index: true }, // blocked by
		to: { type: mongoose.Types.ObjectId, ref: 'users', required: true, index: true } // blocked to
	},
	{
		timestamps: true,
		versionKey: false,
		collection: 'blocks'
	}
);

export default mongoose.model<any>('blocks', BlockSchema);
