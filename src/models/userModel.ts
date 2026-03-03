import mongoose, { Schema } from 'mongoose';
import { GENDERS, LANGUAGE, USER_ROLE, USER_STATUS } from '../commons/constants';

const UserSchema: Schema = new Schema(
	{
		name: { type: String, required: true },
		email: { type: String, required: true, index: true },
		role: { type: String, default: USER_ROLE.USER, enum: Object.values(USER_ROLE) },
		dob: { type: Date },
		latestUpdates: { type: Boolean, default: false },
		gender: { type: Number, enum: Object.values(GENDERS) },
		passwordKey: { type: String },
		password: { type: String, required: false },
		googleId: { type: String, required: false, index: true },
		appleSub: { type: String, required: false, index: true },
		facebookId: { type: String, required: false, index: true },
		isVerified: { type: Boolean, default: false },
		status: { type: Number, default: USER_STATUS.INACTIVE, enum: Object.values(USER_STATUS) },
		isDeleted: { type: Boolean, default: false },
		resetPasswordToken: { type: String },
		registerationEmailSentAt: { type: Date },
		emailVerifiedAt: { type: Date },
		emailVerificationToken: { type: String },
		emailVerificationSecret: { type: String },
		emailVerificationTokenLimit: { type: Number },
		forgotPasswordVerificationTokenLimit: { type: Number },
		sessions: { type: String },
		skipTour: { type: Boolean, default: false },
		deviceToken: { type: String },
		languagePreference: { type: Number, enum: Object.values(LANGUAGE), default: LANGUAGE.ENGLISH },
		registrationInComplete: { type: Boolean },
		userName: { type: String, index: true, unique: true, trim: true },
		description: { type: String },
		privateAccount: { type: Boolean, default: false },
		address: { type: String },
		tags: [ String ],
		profilePicture: { type: String },
		isOnline: { type: Boolean },
		link: { type: String }
	},
	{
		timestamps: true,
		versionKey: false,
		collection: 'users'
	}
);

export default mongoose.model<any>('user', UserSchema);
