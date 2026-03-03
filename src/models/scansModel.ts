import mongoose, { Schema } from 'mongoose';
import { GENDERS, LENGTH_UNIT, WEIGHT_UNIT } from '../commons/constants';

const ScansSchema: Schema = new Schema(
	{
		name: { type: String, required: true },
		dob: { type: Date },
		userId: { type: mongoose.Types.ObjectId, ref: 'users', required: true, index: true },
		gender: { type: Number, enum: Object.values(GENDERS) },
		height: { type: Number },
		weight: { type: Number },
		profilePicture: { type: String },
		measurement: {
			_id: false,
			neck: { type: Number },
			chest: { type: Number },
			waist: { type: Number },
			hips: { type: Number },
			thigh: { type: Number },
			belly: { type: Number },
			shoulder: { type: Number },
			arms: { type: Number },
			wrist: { type: Number },
			ankle: { type: Number },
			bicep: { type: Number },
			forearm: { type: Number },
			calf: { type: Number },
			head: { type: Number },
			insideThighLeg: { type: Number },
			shoulderToCrotch: { type: Number }
		},
		isDefault: { type: Boolean, default: false },
		scansCount: { type: Number, default: 0 },
		lastScan: { type: Date },
		weightUnit: { type: Number, enum: Object.values(WEIGHT_UNIT), default: WEIGHT_UNIT.KG },
		lengthUnit: { type: Number, enum: Object.values(LENGTH_UNIT), default: LENGTH_UNIT.CM }
	},
	{
		timestamps: true,
		versionKey: false,
		collection: 'scans'
	}
);

export default mongoose.model<any>('scans', ScansSchema);
