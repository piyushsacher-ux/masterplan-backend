import mongoose, { Schema } from 'mongoose';

const closetSchema: Schema = new Schema(
	{
		name: { type: String, required: true },
		userId: { type: mongoose.Types.ObjectId, ref: 'users', required: true, index: true },
		isDeleted: { type: Boolean }
	},
	{
		timestamps: true,
		versionKey: false,
		collection: 'closet'
	}
);

export default mongoose.model<any>('closetModel', closetSchema);
