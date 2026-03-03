import mongoose, { Schema } from 'mongoose';
import { LENGTH_UNIT, MEASUREMENT_TYPE, WEIGHT_UNIT, MEASUREMENT_STAT_TYPE } from '../commons/constants';

const measurementSchema: Schema = new Schema(
	{
		height: { type: Number },
		waist: { type: Number },
		belly: { type: Number },
		chest: { type: Number },
		wrist: { type: Number },
		neck: { type: Number },
		arms: { type: Number },
		thigh: { type: Number },
		shoulder: { type: Number },
		hips: { type: Number },
		ankle: { type: Number },
		measurementId: { type: mongoose.Types.ObjectId, index: true },
		fileUsed: { type: String, required: true },
		userId: { type: mongoose.Types.ObjectId, ref: 'users', required: true, index: true },
		profileId: { type: mongoose.Types.ObjectId, ref: 'scans', required: true, index: true },
		name: { type: String },
		weight: { type: Number },
		dob: { type: Date },
		gender: { type: Number },
		profilePicture: { type: String },
		retryCount: { type: Number, default: 0 },
		type: { type: Number, enum: Object.values(MEASUREMENT_TYPE) },
		status: { type: Number, enum: Object.values(MEASUREMENT_STAT_TYPE) },
		weightUnit: { type: Number, enum: Object.values(WEIGHT_UNIT), default: WEIGHT_UNIT.KG },
		lengthUnit: { type: Number, enum: Object.values(LENGTH_UNIT), default: LENGTH_UNIT.CM },
		bicep: { type: Number },
		forearm: { type: Number },
		calf: { type: Number },
		head: { type: Number },
		insideThighLeg: { type: Number },
		shoulderToCrotch: { type: Number }
	},
	{
		timestamps: true,
		versionKey: false,
		collection: 'measurements'
	}
);

export default mongoose.model<any>('measurementModel', measurementSchema);
