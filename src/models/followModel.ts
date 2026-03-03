import mongoose, { Schema } from 'mongoose';

const FollowSchema: Schema = new Schema(
	{
		by: { type: mongoose.Types.ObjectId, ref: 'users', required: true, index: true }, // followed by
		to: { type: mongoose.Types.ObjectId, ref: 'users', required: true, index: true }, // followed to
		requested: { type: Boolean, default: false }, // IF USER IS PRIVATE ACCOUNT THEN IT WILL BE TRUE
		approvedAt: { type: Date }
	},
	{
		timestamps: true,
		versionKey: false,
		collection: 'follows'
	}
);

export default mongoose.model<any>('follows', FollowSchema);
