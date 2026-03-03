import jwt from 'jsonwebtoken';
import UserModel from '../models/userModel';
import scansModel from '../models/scansModel';
import followModel from '../models/followModel';
import dbService from '../services/databaseService';
import { convertIdToMongooseId, sendEmail } from '../utils/commonFunctions';
import { createErrorResponse, createSuccessResponse } from '../commons/responseHelpers';
import { comparePassword, decryptJWTToken, generateCompleteFileUrlAggregate, generateJWTToken, generateRandomKey, generateSecureOTP, getApplePublicKey, getFacebookUserData, hashPassword, USER_BASIC_PROJECTION, verifyFirebaseToken } from '../utils/utils';
import blockModel from '../models/blockModel';
import reportModel from '../models/reportModel';
import { saveSingleNotification } from '../services/notificationService';
import conversationRoomModel from '../models/conversationRoomModel';
import socketConnection from '../services/socketService';
import { SOCKET_EVENTS } from '../commons/socketHelpers';
import errorLogsModel from '../models/errorLogsModel';
import { ERROR_TYPES, RESPONSE_MESSAGES, EMAIL_TYPES, LOGIN_TYPE, USER_STATUS, FOLLOW_TYPE, IN_APP_NOTIFICATION_TYPE, NOTIFICATION_CONTENT, ERROR_LOGS_TYPES, USER_VALIDATION_CHECK, SOCKET_ROOM_USER_STATUS, USER_VALIDATION_CHECK_WITH_ROLE, POST_TYPE } from '../commons/constants';
/**
 * Handles user login by verifying email and password, and generating a JWT token.
 * @param payload
 * @returns
 */
export const loginUser = async (payload: any) => {
	const { email, password, type, googleToken, appleToken, facebookToken, languagePreference, deviceToken } = payload;

	let user;
	if (type === LOGIN_TYPE.NORMAL) {
		// Check if user exists
		const userValidationCheck: any = { ...USER_VALIDATION_CHECK };
		delete userValidationCheck.status;
		user = await dbService.findOne(UserModel, { email, ...userValidationCheck });
		if (!user) {
			throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.INVALID_EMAIL, ERROR_TYPES.BAD_REQUEST);
		} else if (!user?.isVerified) {
			throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.PLEASE_VERIFY_YOUR_EMAIL, ERROR_TYPES.BAD_REQUEST);
		}

		// Compare password
		const isMatch = user.password ? await comparePassword(password, user.password || '') : false;
		if (!isMatch) {
			throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.INVALID_EMAIL_OR_PASSWORD, ERROR_TYPES.BAD_REQUEST);
		}
	} else if (type === LOGIN_TYPE.APPLE) {
		try {
			const decodedHeader = jwt.decode(appleToken, { complete: true });
			if (!decodedHeader) {
				throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.APPLE_SIGIN_FAILED, ERROR_TYPES.BAD_REQUEST);
			}

			const applePublicKey = await getApplePublicKey(decodedHeader.header.kid);

			// Verify JWT using Apple's public key
			const decodedToken: any = jwt.verify(appleToken, applePublicKey, { algorithms: [ 'RS256' ] });
			if (decodedToken?.aud !== process.env.APPLE_CLIENT_ID) {
				throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.APPLE_SIGIN_FAILED, ERROR_TYPES.BAD_REQUEST);
			}

			user = await dbService.findOne(UserModel, { appleSub: decodedToken?.sub, isDeleted: { $ne: true } });
			if (!user) {
				const newUser = {
					name: decodedToken?.email.split('@')[0] || 'Unknown',
					email: decodedToken?.email,
					appleSub: decodedToken?.sub,
					status: USER_STATUS.ACTIVE,
					isVerified: true,
					emailVerifiedAt: new Date(),
					languagePreference,
					registrationInComplete: true
				};

				user = await dbService.create(UserModel, newUser);
			}
		} catch (e: any) {
			console.log('Error in apple login', e);
			await dbService.create(errorLogsModel, { message: RESPONSE_MESSAGES.APPLE_SIGIN_FAILED, errorType: ERROR_LOGS_TYPES.APPLE_SIGIN_FAILED, stackTrace: e.stack });
			throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.APPLE_SIGIN_FAILED, ERROR_TYPES.BAD_REQUEST);
		}
	} else if (type === LOGIN_TYPE.FACEBOOK) {
		try {
			const decodedToken = await getFacebookUserData(facebookToken);
			if (!decodedToken) {
				throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.FACEBOOK_SIGIN_FAILED, ERROR_TYPES.BAD_REQUEST);
			}

			user = await dbService.findOne(UserModel, { email: decodedToken?.email, isDeleted: { $ne: true } });

			if (!user) {
				user = await dbService.findOne(UserModel, { facebookId: decodedToken?.id, isDeleted: { $ne: true } });

				if (!user) {
					const newUser = {
						name: decodedToken?.name || decodedToken?.email.split('@')[0] || 'Unknown',
						email: decodedToken?.email,
						facebookId: decodedToken?.id,
						status: USER_STATUS.ACTIVE,
						isVerified: true,
						languagePreference,
						emailVerifiedAt: new Date(),
						registrationInComplete: true
					};
					user = await dbService.create(UserModel, newUser);
				}
			} else {
				const dataToBeUpdated: any = {};
				if (!user?.isVerified) {
					dataToBeUpdated.emailVerifiedAt = new Date();
					dataToBeUpdated.status = USER_STATUS.ACTIVE;
					dataToBeUpdated.isVerified = true;
				}
				if (!user?.facebookId) {
					dataToBeUpdated.facebookId = decodedToken?.id;
				}
				if (!user.isVerified || !user.facebookId) {
					await dbService.findOneAndUpdate(UserModel, { email: decodedToken?.email, isDeleted: { $ne: true } }, { $set: dataToBeUpdated });
				}
			}
		} catch (e: any) {
			console.log('Error in sigin using facebook', e);
			await dbService.create(errorLogsModel, { message: RESPONSE_MESSAGES.FACEBOOK_SIGIN_FAILED, errorType: ERROR_LOGS_TYPES.FACEBOOK_SIGIN_FAILED, stackTrace: e.stack });
			throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.FACEBOOK_SIGIN_FAILED, ERROR_TYPES.BAD_REQUEST);
		}
	} else {
		let googleDetails: any = {};
		try {
			googleDetails = await verifyFirebaseToken(googleToken);
		} catch (e: any) {
			console.log('Error in google login', e);
			await dbService.create(errorLogsModel, { message: RESPONSE_MESSAGES.GOOGLE_SIGIN_FAILED, errorType: ERROR_LOGS_TYPES.GOOGLE_SIGIN_FAILED, stackTrace: e.stack });
			throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.GOOGLE_SIGIN_FAILED, ERROR_TYPES.BAD_REQUEST);
		}

		if (!googleDetails.email) {
			throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.INVALID_EMAIL, ERROR_TYPES.BAD_REQUEST);
		}

		user = await dbService.findOne(UserModel, { email: googleDetails.email, isDeleted: { $ne: true } });
		if (!user) {
			const newUser = {
				name: googleDetails?.name || googleDetails?.email.split('@')[0] || 'Unknown',
				email: googleDetails?.email,
				status: USER_STATUS.ACTIVE,
				isVerified: true,
				emailVerifiedAt: new Date(),
				registrationInComplete: true
			};

			user = await dbService.create(UserModel, newUser);
		}

		const dataToBeUpdated: any = {};
		if (!user?.isVerified) {
			dataToBeUpdated.emailVerifiedAt = new Date();
			dataToBeUpdated.status = USER_STATUS.ACTIVE;
			dataToBeUpdated.isVerified = true;
		}
		if (!user?.googleId) {
			dataToBeUpdated.googleId = googleDetails.user_id;
		}
		if (!user.isVerified || !user.googleId) {
			await dbService.findOneAndUpdate(UserModel, { email: googleDetails.email, isDeleted: { $ne: true } }, { $set: dataToBeUpdated });
		}
	}

	if (user.status === USER_STATUS.INACTIVE) {
		throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.ACCOUNT_SUSPENDED, ERROR_TYPES.BAD_REQUEST);
	}

	// create JWT token here.
	const { token, sessionKey } = generateJWTToken(user._id as string);

	user = await dbService.findOneAndUpdate(
		UserModel,
		{ _id: user._id, isDeleted: { $ne: true } },
		{
			$set: { sessions: sessionKey, deviceToken },
			$unset: { resetPasswordToken: 1, emailVerificationSecret: 1, registerationEmailSentAt: 1 }
		},
		{ new: true }
	);

	delete user.password;
	delete user.googleId;
	delete user.passwordKey;
	delete user.sessions;
	delete user.emailVerifiedAt;
	delete user.emailVerificationToken;
	delete user.emailVerificationTokenLimit;
	delete user.forgotPasswordVerificationTokenLimit;

	return createSuccessResponse(languagePreference, RESPONSE_MESSAGES.LOGIN_SUCCESSFUL, { user, token });
};

/**
 * Handles forgot password functionality by generating a reset token and sending it to the user's email.
 * @param payload
 * @returns
 */
export const forgotPassword = async (payload: any) => {
	const { email, languagePreference } = payload;

	// Check if user exists
	const user = await dbService.findOne(UserModel, { email, ...USER_VALIDATION_CHECK });
	if (!user) {
		throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.INVALID_EMAIL, ERROR_TYPES.BAD_REQUEST);
	}
	if (user?.registerationEmailSentAt && new Date().getTime() - new Date(user.registerationEmailSentAt).getTime() < 30000) {
		throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.TRY_AFTER_SOMETIME, ERROR_TYPES.BAD_REQUEST);
	}
	const otp = generateSecureOTP();

	// Generate reset token
	const resetToken = generateRandomKey();
	const emailVerificationSecret = await hashPassword(otp);

	// Send email with reset token
	sendEmail({ otp, email }, EMAIL_TYPES.FORGOT_PASSWORD_EMAIL);

	await dbService.updateOne(UserModel, { _id: user._id }, { $set: { resetPasswordToken: resetToken, emailVerificationSecret, registerationEmailSentAt: new Date(), forgotPasswordVerificationTokenLimit: 0 } });

	return createSuccessResponse(languagePreference, RESPONSE_MESSAGES.RESET_LINK_SENT, { email: user.email, resetToken });
};

/**
 * Handles change password functionality by verifying the reset token and updating the user's password.
 * @param payload
 * @returns
 */
export const resetPasswordVerify = async (payload: any) => {
	const { resetToken, otp, languagePreference } = payload;

	// Check if user exists
	const user = await dbService.findOne(UserModel, { resetPasswordToken: resetToken, ...USER_VALIDATION_CHECK });
	if (!user) {
		throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.TOKEN_EXPIRED_ERROR, ERROR_TYPES.BAD_REQUEST);
	} else if (user?.registerationEmailSentAt && new Date().getTime() - new Date(user.registerationEmailSentAt).getTime() > 600000) {
		throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.TOKEN_EXPIRED_ERROR, ERROR_TYPES.BAD_REQUEST);
	}

	if (user.forgotPasswordVerificationTokenLimit > 2) {
		await dbService.updateOne(UserModel, { resetPasswordToken: resetToken }, { $unset: { resetPasswordToken: 1, emailVerificationSecret: 1 } });
		throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.TOKEN_EXPIRED_ERROR, ERROR_TYPES.UNAUTHORIZED);
	}

	if (!user.emailVerificationSecret) {
		throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.TOKEN_EXPIRED_ERROR, ERROR_TYPES.BAD_REQUEST);
	}

	const isMatch = await comparePassword(otp, user.emailVerificationSecret);
	if (!isMatch) {
		await dbService.updateOne(UserModel, { resetPasswordToken: resetToken }, { $inc: { forgotPasswordVerificationTokenLimit: 1 } });
		if (user.forgotPasswordVerificationTokenLimit === 2) {
			throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.TOKEN_EXPIRED_ERROR, ERROR_TYPES.UNAUTHORIZED);
		}
		throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.INVALID_OTP, ERROR_TYPES.BAD_REQUEST);
	}

	const token = generateRandomKey();
	await dbService.updateOne(UserModel, { _id: user._id }, { $set: { resetPasswordToken: token, registerationEmailSentAt: new Date() }, $unset: { passwordKey: 1, emailVerificationSecret: 1 } });

	return createSuccessResponse(languagePreference, RESPONSE_MESSAGES.EMAIL_VERIFIED_SUCCESSFULLY, { resetPasswordToken: token });
};

/**
 * Resets the user's password by verifying the reset token and updating the user's password.
 * @param payload
 * @returns
 */
export const resetPassword = async (payload: any) => {
	const { resetPasswordToken, newPassword, languagePreference } = payload;

	const user = await dbService.findOne(UserModel, { resetPasswordToken, ...USER_VALIDATION_CHECK });
	if (!user) {
		throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.UNAUTHORIZED, ERROR_TYPES.UNAUTHORIZED);
	}
	if (user?.registerationEmailSentAt && new Date().getTime() - new Date(user.registerationEmailSentAt).getTime() > 600000) {
		throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.TOKEN_EXPIRED_ERROR, ERROR_TYPES.BAD_REQUEST);
	}
	// Hash new password
	const hashedPassword = await hashPassword(newPassword);

	// Update user's password
	await dbService.updateOne(UserModel, { _id: user._id }, { $set: { password: hashedPassword }, $unset: { resetPasswordToken: 1, passwordKey: 1 } });

	return createSuccessResponse(languagePreference, RESPONSE_MESSAGES.PASSWORD_CHANGED_SUCCESSFULLY);
};

/**
 * Changes the user's password.
 * @param payload
 * @returns
 */
export const changePassword = async (payload: any) => {
	const { oldPassword, newPassword } = payload;

	const user = await dbService.findOne(UserModel, { _id: payload.user._id, ...USER_VALIDATION_CHECK }, { password: 1 });

	// Validate the old password
	const isOldPasswordValid = await comparePassword(oldPassword, user.password);
	if (!isOldPasswordValid) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.INVALID_PASSWORD, ERROR_TYPES.BAD_REQUEST);
	}

	// Hash the new password
	const hashedPassword = await hashPassword(newPassword);

	// Update the user's password and remove resetPasswordToken and passwordKey
	await dbService.updateOne(UserModel, { _id: user._id }, { $set: { password: hashedPassword } });

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.PASSWORD_CHANGED_SUCCESSFULLY);
};

/**
 * Logs out a user by removing the session token.
 * @param payload
 * @returns
 */
export const logoutUser = async (payload: any) => {
	const userId = payload?.user?._id;

	const user = await dbService.findOne(UserModel, { _id: userId, ...USER_VALIDATION_CHECK });
	if (!user) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}
	await dbService.updateOne(UserModel, { _id: userId }, { $unset: { sessions: 1, deviceToken: 1 } });

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.LOGOUT_SUCCESSFUL);
};

/**
 * Registers a user via email.
 * @param payload
 * @returns
 */
export const registerUserViaEmail = async (payload: any) => {
	const { email } = payload;

	// Check if user already exists
	const existingUser = await dbService.findOne(UserModel, { email, isDeleted: { $ne: true } });
	if (existingUser?.isVerified) {
		throw createErrorResponse(payload?.languagePreference, RESPONSE_MESSAGES.USER_ALREADY_EXISTS, ERROR_TYPES.BAD_REQUEST);
	} else if (existingUser?.registerationEmailSentAt && new Date().getTime() - new Date(existingUser.registerationEmailSentAt).getTime() < 30000) {
		throw createErrorResponse(payload?.languagePreference, RESPONSE_MESSAGES.TRY_AFTER_SOMETIME, ERROR_TYPES.BAD_REQUEST);
	}

	const otp = generateSecureOTP();
	// Create new user
	const registerationEmailSentAt = new Date();
	const emailVerificationToken = generateRandomKey();
	const emailVerificationSecret = await hashPassword(otp);
	const newUser = { emailVerificationToken, emailVerificationSecret, registerationEmailSentAt, isVerified: false, emailVerificationTokenLimit: 0 };

	const createdUser = await dbService.findOneAndUpdate(UserModel, { email, isDeleted: { $ne: true } }, newUser, { upsert: true, new: true });

	sendEmail({ otp, email }, EMAIL_TYPES.WELCOME_EMAIL);

	return createSuccessResponse(payload?.languagePreference, RESPONSE_MESSAGES.EMAIL_SENT_TO_YOUR_EMAIL, { email: createdUser.email, emailVerificationToken: createdUser.emailVerificationToken });
};

/**
 * Verify the user's email by sending a verification token.
 * @param payload
 * @returns
 */
export const verifyUserEmail = async (payload: any) => {
	const { emailVerificationToken, otp } = payload;

	const user = await dbService.findOne(UserModel, { emailVerificationToken });
	if (!user) {
		throw createErrorResponse(payload?.languagePreference, RESPONSE_MESSAGES.TOKEN_EXPIRED_ERROR, ERROR_TYPES.BAD_REQUEST);
	} else if (user?.registerationEmailSentAt && new Date().getTime() - new Date(user.registerationEmailSentAt).getTime() > 600000) {
		throw createErrorResponse(payload?.languagePreference, RESPONSE_MESSAGES.TOKEN_EXPIRED_ERROR, ERROR_TYPES.BAD_REQUEST);
	} else if (user.emailVerificationTokenLimit > 2) {
		await dbService.updateOne(UserModel, { emailVerificationToken }, { $unset: { emailVerificationToken: 1, emailVerificationSecret: 1 } });
		throw createErrorResponse(payload?.languagePreference, RESPONSE_MESSAGES.TOKEN_EXPIRED_ERROR, ERROR_TYPES.UNAUTHORIZED);
	}

	const isMatch = await comparePassword(otp, user.emailVerificationSecret);
	if (!isMatch) {
		await dbService.updateOne(UserModel, { emailVerificationToken }, { $inc: { emailVerificationTokenLimit: 1 } });
		if (user.emailVerificationTokenLimit === 2) {
			throw createErrorResponse(payload?.languagePreference, RESPONSE_MESSAGES.TOKEN_EXPIRED_ERROR, ERROR_TYPES.UNAUTHORIZED);
		}
		throw createErrorResponse(payload?.languagePreference, RESPONSE_MESSAGES.INVALID_OTP, ERROR_TYPES.BAD_REQUEST);
	}

	const { token, sessionKey } = generateJWTToken(user._id as string);

	await dbService.updateOne(UserModel, { emailVerificationToken }, { $set: { emailVerifiedAt: new Date(), sessions: sessionKey }, $unset: { emailVerificationToken: 1, emailVerificationSecret: 1, emailVerificationTokenLimit: 1, registerationEmailSentAt: 1 } });
	const data = { email: user.email, token };

	return createSuccessResponse(payload?.languagePreference, RESPONSE_MESSAGES.EMAIL_VERIFIED_SUCCESSFULLY, data);
};

/**
 * Register user details with name, date of birth, gender, password and status.
 * @param payload
 * @returns
 */
export const registerUserDetails = async (payload: any) => {
	const { name, dob, gender, password, latestUpdates, languagePreference, userName } = payload;
	const token = payload?.authToken || '';
	if (!token) {
		return createErrorResponse(languagePreference, RESPONSE_MESSAGES.UNAUTHORIZED, ERROR_TYPES.UNAUTHORIZED);
	}

	const tokenDetails = decryptJWTToken(token);
	payload.user = await dbService.findOne(UserModel, { _id: tokenDetails.id, sessions: tokenDetails.sessionKey, isDeleted: { $ne: true }, isVerified: false, status: USER_STATUS.INACTIVE });

	if (!payload.user) {
		return createErrorResponse(languagePreference, RESPONSE_MESSAGES.UNAUTHORIZED, ERROR_TYPES.UNAUTHORIZED);
	} else if (payload.user?.isVerified && (payload.user?.name || payload.user?.gender || payload.user?.password)) {
		throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.USER_ALREADY_EXISTS, ERROR_TYPES.BAD_REQUEST);
	}

	// if (dob) {
	// 	const dobDate = new Date(dob);
	// 	const today = new Date();

	// 	// Calculate the age properly
	// 	let age = today.getFullYear() - dobDate.getFullYear();
	// 	const monthDiff = today.getMonth() - dobDate.getMonth();
	// 	const dayDiff = today.getDate() - dobDate.getDate();

	// 	// Adjust age if birthday hasn't occurred yet this year
	// 	if (monthDiff < 0 || (monthDiff === 0 && dayDiff < 0)) {
	// 		age--;
	// 	}

	// 	if (dobDate > today || age < 13) {
	// 		throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.AGE_NOT_ENOUGH, ERROR_TYPES.BAD_REQUEST);
	// 	}
	// }

	if (payload.user?.isVerified) {
		throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.USER_ALREADY_EXISTS, ERROR_TYPES.BAD_REQUEST);
	}

	if (userName && userName !== payload.user?.userName) {
		// check userName already exists
		const userNameExists = await dbService.findOne(UserModel, { userName, isDeleted: false });
		if (userNameExists) {
			throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USERNAME_ALREADY_EXISTS, ERROR_TYPES.BAD_REQUEST);
		}
	}

	// create JWT token here.
	const signedToken = generateJWTToken(payload.user._id as string);
	// Create new user
	const newUser = {
		name,
		dob,
		gender,
		latestUpdates,
		sessions: signedToken.sessionKey,
		languagePreference,
		userName,
		password: await hashPassword(password),
		status: USER_STATUS.ACTIVE,
		isVerified: true,
		...(payload.user?.emailVerifiedAt ? {} : { emailVerifiedAt: new Date() }),
		...(payload.description ? { description: payload.description } : {}),
		...(payload.privateAccount ? { privateAccount: payload.privateAccount } : {}),
		...(payload.deviceToken ? { deviceToken: payload.deviceToken } : {}),
		...(payload.address ? { address: payload.address } : {}),
		...(payload?.tags?.length ? { tags: payload.tags } : {}),
		...(payload?.link ? { tags: payload.link } : {})
	};

	const createdUser = await dbService.updateOne(UserModel, { _id: payload.user._id }, newUser);

	if (!createdUser) {
		throw createErrorResponse(languagePreference, RESPONSE_MESSAGES.ERROR_REGISTERING_USER, ERROR_TYPES.INTERNAL_SERVER_ERROR);
	}

	if (!createdUser?.registrationInComplete) {
		const defaultUser = {
			name,
			dob,
			gender,
			height: 0,
			weight: 0,
			userId: createdUser._id,
			profilePicture: createdUser.profilePicture,
			isDefault: true
		};
		await dbService.findOneAndUpdate(scansModel, { _id: payload.user._id, userId: payload.user._id, isDefault: true }, defaultUser, { upsert: true });
	}

	return createSuccessResponse(languagePreference, RESPONSE_MESSAGES.USER_REGISTERED_SUCCESSFULLY, { email: payload.user?.email, name, dob, gender, token: signedToken.token, userId: payload.user._id, languagePreference });
};

/**
 * Update user details with name, date of birth, gender, and latest updates.
 * @param payload
 * @returns
 */
export const updateUserDetails = async (payload: any) => {
	const { name, dob, gender, userName, description, privateAccount, deviceToken, address, tags = [], link, profilePicture } = payload;

	// if (dob) {
	// 	const dobDate = new Date(dob);
	// 	const today = new Date();

	// 	// Calculate the age properly
	// 	let age = today.getFullYear() - dobDate.getFullYear();
	// 	const monthDiff = today.getMonth() - dobDate.getMonth();
	// 	const dayDiff = today.getDate() - dobDate.getDate();

	// 	// Adjust age if birthday hasn't occurred yet this year
	// 	if (monthDiff < 0 || (monthDiff === 0 && dayDiff < 0)) {
	// 		age--;
	// 	}

	// 	if (dobDate > today || age < 13) {
	// 		throw createErrorResponse(payload?.user?.languagePreference || 0, RESPONSE_MESSAGES.AGE_NOT_ENOUGH, ERROR_TYPES.BAD_REQUEST);
	// 	}
	// }

	if (!payload.user?.isVerified) {
		throw createErrorResponse(payload?.user?.languagePreference || 0, RESPONSE_MESSAGES.USER_ALREADY_EXISTS, ERROR_TYPES.BAD_REQUEST);
	}

	if (userName && userName !== payload.user?.userName) {
		// check userName already exists
		const userNameExists = await dbService.findOne(UserModel, { userName, isDeleted: false });
		if (userNameExists) {
			throw createErrorResponse(payload?.user?.languagePreference || 0, RESPONSE_MESSAGES.USERNAME_ALREADY_EXISTS, ERROR_TYPES.BAD_REQUEST);
		}
	}

	const newUser: any = {
		...(name ? { name } : {}),
		...(dob ? { dob } : {}),
		...(gender ? { gender } : {}),
		...(description ? { description } : {}),
		...(userName ? { userName } : {}),
		...(typeof privateAccount === 'boolean' ? { privateAccount } : {}),
		...(deviceToken ? { deviceToken } : {}),
		...(address ? { address: address } : {}),
		...(tags?.length ? { tags: tags } : {}),
		...(link ? { link: link } : {}),
		...(profilePicture ? { profilePicture } : {})
	};

	let jwtToken: any = { sessionKey: '', token: '' };
	if (payload?.user?.registrationInComplete) {
		jwtToken = generateJWTToken(payload?.user._id as string);
		newUser.sessions = jwtToken.sessionKey;
	}

	const createdUser = await dbService.updateOne(UserModel, { _id: payload.user._id }, { $set: newUser, $unset: { registrationInComplete: 1 } });

	if (!createdUser) {
		throw createErrorResponse(payload?.user?.languagePreference || 0, RESPONSE_MESSAGES.ERROR_REGISTERING_USER, ERROR_TYPES.INTERNAL_SERVER_ERROR);
	}
	if (newUser.sessions) {
		delete newUser['sessions'];
		newUser.token = jwtToken.token;
	}

	if (!createdUser?.registrationInComplete) {
		const defaultUser = {
			name,
			dob,
			gender,
			height: 0,
			weight: 0,
			userId: createdUser._id,
			profilePicture: createdUser.profilePicture,
			isDefault: true
		};
		await dbService.findOneAndUpdate(scansModel, { _id: payload.user._id, userId: payload.user._id, isDefault: true }, defaultUser, { upsert: true });
		//sync profile picture if it is updated

		await dbService.findOneAndUpdate(
			scansModel,
			{ _id: payload.user._id },
			{
				$set: {
					...(name ? { name } : {}),
					...(dob ? { dob } : {}),
					...(gender ? { gender } : {}),
					...(description ? { description } : {}),
					...(userName ? { userName } : {}),
					...(profilePicture ? { profilePicture } : {})
				}
			}
		);
	}

	return createSuccessResponse(payload?.user?.languagePreference || 0, RESPONSE_MESSAGES.PROFILE_UPDATED_SUCCESSFULLY, newUser);
};

/**
 * Deletes a user from the database.
 * @param payload
 * @returns
 */
export const deletionRequest = async (payload: any) => {
	const user = await dbService.findOneAndDelete(UserModel, { _id: payload?.user?._id, ...USER_VALIDATION_CHECK });
	if (!user) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}
	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_DELETED_SUCCESSFULLY);
};

/**
 * Gets a user's details from the database.
 * @param payload
 * @returns
 */
export const getUserDetails = async (payload: any) => {
	const user = await dbService.findOne(UserModel, { _id: payload?.user?._id, ...USER_VALIDATION_CHECK }, { password: 0, googleId: 0, passwordKey: 0, sessions: 0, resetPasswordToken: 0, emailVerificationSecret: 0, emailVerificationToken: 0, emailVerificationTokenLimit: 0, registerationEmailSentAt: 0 });
	if (!user) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}
	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, user);
};

/**
 * Sets the user's skipTour flag to true.
 * @param payload
 * @returns
 */
export const skipTour = async (payload: any) => {
	const user = await dbService.findOneAndUpdate(UserModel, { _id: payload?.user?._id, ...USER_VALIDATION_CHECK }, { $set: { skipTour: true } }, { new: true });
	if (!user) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}
	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.TOUR_SKIPPED_SUCCESSFULLY);
};

/**
 * Updates the user's language preference.
 * @param payload
 * @returns
 */
export const selectLanguage = async (payload: any) => {
	const { languagePreference } = payload;

	const user = await dbService.findOneAndUpdate(UserModel, { _id: payload?.user?._id, ...USER_VALIDATION_CHECK }, { $set: { languagePreference } });
	if (!user) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}

	return createSuccessResponse(languagePreference, RESPONSE_MESSAGES.LANGUAGE_UPDATED_SUCCESSFULLY);
};

/**
 * Fetches a list of users from the database.
 * @param payload
 * @returns
 */
export const getUsers = async (payload: any) => {
	const { _id, sortKey, sortOrder, search, isFollower, isRequestedFollower, isFollowing, isRequestedFollowing, userId, postLikeId } = payload;

	let relatedUserId = payload.user._id;

	if (userId && userId.toString() !== payload.user._id) {
		relatedUserId = userId;

		const relatedUser = await dbService.findOne(UserModel, { _id: userId, ...USER_VALIDATION_CHECK_WITH_ROLE });
		if (!relatedUser) {
			throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
		}
		if (relatedUser.privateAccount) {
			const isYouFollowRelatedUser = await dbService.findOne(followModel, { to: userId, by: payload.user._id, requested: false });
			if (!isYouFollowRelatedUser) throw createErrorResponse(payload?.user?.languagePreference || 0, RESPONSE_MESSAGES.USER_PRIVATE_ACCOUNT, ERROR_TYPES.DATA_NOT_FOUND);
		}
	}

	const matchCriteria: any = { _id: _id || { $ne: relatedUserId }, ...USER_VALIDATION_CHECK_WITH_ROLE };
	if (postLikeId && !_id) {
		delete matchCriteria._id;
	}
	const followingMatchCriteria: any = {};

	if (typeof isFollower === 'boolean') {
		followingMatchCriteria.isFollower = isFollower;
	}
	if (typeof isRequestedFollower === 'boolean') {
		followingMatchCriteria.isRequestedFollower = isRequestedFollower;
	}
	if (typeof isFollowing === 'boolean') {
		followingMatchCriteria.isFollowing = isFollowing;
	}
	if (typeof isRequestedFollowing === 'boolean') {
		followingMatchCriteria.isRequestedFollowing = isRequestedFollowing;
	}

	if (search) {
		const searchQuery = { $regex: payload.search, $options: 'i' };
		matchCriteria.$or = [
			{ 'profile.name': searchQuery },
			// { email: searchQuery },
			{ userName: searchQuery }
			// { description: searchQuery }
		];
		// await dbService.findOneAndUpdate(searchModel, { searchBy: payload.user._id, text: search }, { $set: { searchAt: Date.now() } }, { new: true, upsert: true }); // Log the search query;
	}

	const data: any = (
		await dbService.aggregate(UserModel, [
			...(postLikeId
				? [
					{
						$lookup: {
							from: 'likes',
							localField: '_id',
							foreignField: 'userId',
							as: 'likesData',
							pipeline: [
								{
									$match: {
										postId: postLikeId,
										commentId: { $exists: false }
									}
								}
							]
						}
					},
					{
						$addFields: {
							isLiked: { $ifNull: [ { $gt: [ { $size: '$likesData' }, 0 ] }, false ] }
						}
					},
					{
						$match: { isLiked: true }
					}
				]
				: []),
			{
				$lookup: {
					from: 'scans',
					localField: '_id',
					foreignField: '_id',
					as: 'profile'
				}
			},
			{ $unwind: '$profile' },
			{
				$match: matchCriteria
			},
			// remove block user from list
			{
				$lookup: {
					from: 'blocks',
					as: 'block',
					let: { userId: '$_id' },
					pipeline: [
						{
							$match: {
								$expr: {
									$or: [
										{
											$and: [ { $eq: [ '$by', '$$userId' ] }, { $eq: [ '$to', payload.user._id ] } ]
										},
										{
											$and: [ { $eq: [ '$to', '$$userId' ] }, { $eq: [ '$by', payload.user._id ] } ]
										}
									]
								}
							}
						}
					]
				}
			},
			{
				$match: { block: { $size: 0 } }
			},
			// handle flowing data
			{
				$lookup: {
					from: 'follows',
					as: 'follower',
					let: { userId: '$_id' },
					pipeline: [
						{
							$match: {
								$expr: {
									$and: [ { $eq: [ '$to', relatedUserId ] }, { $eq: [ '$by', '$$userId' ] } ]
								}
							}
						}
					]
				}
			},
			{
				$unwind: { path: '$follower', preserveNullAndEmptyArrays: true }
			},
			{
				$addFields: {
					isFollower: {
						$cond: {
							if: { $and: [ { $ne: [ '$follower', null ] }, { $eq: [ '$follower.requested', false ] } ] },
							then: true,
							else: false
						}
					},
					isRequestedFollower: {
						$cond: {
							if: { $and: [ { $ne: [ '$follower', null ] }, { $eq: [ '$follower.requested', true ] } ] },
							then: true,
							else: false
						}
					}
				}
			},
			{
				$lookup: {
					from: 'follows',
					as: 'following',
					let: { userId: '$_id' },
					pipeline: [
						{
							$match: {
								$expr: {
									$and: [ { $eq: [ '$by', relatedUserId ] }, { $eq: [ '$to', '$$userId' ] } ]
								}
							}
						}
					]
				}
			},
			{
				$unwind: { path: '$following', preserveNullAndEmptyArrays: true }
			},
			{
				$addFields: {
					isFollowing: {
						$cond: {
							if: { $and: [ { $ne: [ '$following', null ] }, { $eq: [ '$following.requested', false ] } ] },
							then: true,
							else: false
						}
					},
					isRequestedFollowing: {
						$cond: {
							if: { $and: [ { $ne: [ '$following', null ] }, { $eq: [ '$following.requested', true ] } ] },
							then: true,
							else: false
						}
					},
					'profile.profilePicture': generateCompleteFileUrlAggregate('$profile.profilePicture')
				}
			},
			{
				$match: followingMatchCriteria
			},
			{
				$sort: { [sortKey]: sortOrder }
			},
			{
				$project: {
					_id: 1,
					name: 1,
					email: 1,
					userName: 1,
					description: 1,
					isFollower: 1,
					isRequestedFollower: 1,
					isFollowing: 1,
					isRequestedFollowing: 1,
					privateAccount: 1,
					profile: 1,
					address: 1,
					tags: 1,
					link: 1
				}
			},
			{
				$facet: {
					data: [
						{ $skip: payload.skip },
						{ $limit: payload.limit },
						{
							$lookup: {
								from: 'follows',
								as: 'followers',
								let: { userId: '$_id' },
								pipeline: [
									{
										$match: {
											$expr: {
												$and: [ { $eq: [ '$to', '$$userId' ] }, { $eq: [ '$requested', false ] } ]
											}
										}
									},
									{
										$count: 'followerCount'
									}
								]
							}
						},
						{
							$lookup: {
								from: 'follows',
								as: 'followings',
								let: { userId: '$_id' },
								pipeline: [
									{
										$match: {
											$expr: {
												$and: [ { $eq: [ '$by', '$$userId' ] }, { $eq: [ '$requested', false ] } ]
											}
										}
									},
									{
										$count: 'followingCount'
									}
								]
							}
						},
						{
							$addFields: {
								followerCount: {
									$cond: {
										if: { $ne: [ '$followers', [] ] },
										then: { $arrayElemAt: [ '$followers.followerCount', 0 ] },
										else: 0
									}
								},
								followingCount: {
									$cond: {
										if: { $ne: [ '$followings', [] ] },
										then: { $arrayElemAt: [ '$followings.followingCount', 0 ] },
										else: 0
									}
								}
							}
						},
						{
							$project: {
								followers: 0,
								followings: 0
							}
						},
						{
							$lookup: {
								from: 'posts',
								as: 'stories',
								let: { userId: '$_id' },
								pipeline: [
									{
										$match: {
											$expr: {
												$and: [ { $eq: [ '$userId', '$$userId' ] }, { $eq: [ '$postType', POST_TYPE.STORY ] }, { $ne: [ '$isDeleted', true ] } ]
											}
										}
									},
									{
										$sort: { createdAt: -1 }
									},
									// is liked by user
									{
										$lookup: {
											from: 'likes',
											localField: '_id',
											foreignField: 'postId',
											as: 'likesData',
											pipeline: [
												{
													$match: {
														userId: payload.user._id,
														commentId: { $exists: false }
													}
												}
											]
										}
									},
									{
										$addFields: {
											isLiked: { $ifNull: [ { $gt: [ { $size: '$likesData' }, 0 ] }, false ] }
										}
									}
								]
							}
						},
						{
							$addFields: {
								story: {
									$cond: {
										if: { $or: [ { $ne: [ '$privateAccount', true ] }, { $and: [ { $eq: [ '$privateAccount', true ] }, { $eq: [ '$isFollowed', true ] } ] } ] },
										then: '$stories',
										else: '$$REMOVE'
									}
								}
							}
						},
						{
							$project: {
								stories: 0
							}
						},
						{
							$lookup: {
								from: 'follows',
								as: 'mutualFollowers',
								let: { userId: '$_id' },
								pipeline: [
									{
										$match: {
											$expr: {
												$and: [ { $eq: [ '$by', payload.user._id ] }, { $eq: [ '$requested', false ] } ]
											}
										}
									},
									{
										$lookup: {
											from: 'follows',
											as: 'similarFollow',
											let: { userId: '$$userId', by: '$to' },
											pipeline: [
												{
													$match: {
														$expr: {
															$and: [ { $eq: [ '$to', '$$userId' ] }, { $eq: [ '$requested', false ] }, { $eq: [ '$by', '$$by' ] } ]
														}
													}
												}
											]
										}
									},
									{
										$unwind: { path: '$similarFollow' }
									},
									{
										$lookup: {
											from: 'users',
											localField: 'to',
											foreignField: '_id',
											as: 'similarFollowUserData',
											pipeline: [
												{
													$match: {
														_id: { $ne: payload.user._id },
														...USER_VALIDATION_CHECK_WITH_ROLE
													}
												},
												{
													$project: USER_BASIC_PROJECTION
												}
											]
										}
									},
									{
										$unwind: { path: '$similarFollowUserData' }
									},
									{
										$limit: 5
									}
								]
							}
						},
						{
							$lookup: {
								from: 'follows',
								as: 'mutualFollowerCount',
								let: { userId: '$_id' },
								pipeline: [
									{
										$match: {
											$expr: {
												$and: [ { $eq: [ '$by', payload.user._id ] }, { $eq: [ '$requested', false ] } ]
											}
										}
									},
									{
										$lookup: {
											from: 'follows',
											as: 'similarFollow',
											let: { userId: '$$userId', by: '$to' },
											pipeline: [
												{
													$match: {
														$expr: {
															$and: [ { $eq: [ '$to', '$$userId' ] }, { $eq: [ '$requested', false ] }, { $eq: [ '$by', '$$by' ] } ]
														}
													}
												}
											]
										}
									},
									{
										$unwind: { path: '$similarFollow' }
									},
									{
										$lookup: {
											from: 'users',
											localField: 'to',
											foreignField: '_id',
											as: 'similarFollowUserData',
											pipeline: [
												{
													$match: {
														_id: { $ne: payload.user._id },
														...USER_VALIDATION_CHECK_WITH_ROLE
													}
												},
												{
													$project: USER_BASIC_PROJECTION
												}
											]
										}
									},
									{
										$unwind: { path: '$similarFollowUserData' }
									},
									{
										$count: 'mutualFollowersCount'
									}
								]
							}
						},
						{
							$addFields: {
								mutualFollowers: '$mutualFollowers.similarFollowUserData',
								mutualFollowerCount: { $cond: [ { $gt: [ { $size: '$mutualFollowerCount' }, 0 ] }, { $arrayElemAt: [ '$mutualFollowerCount.mutualFollowersCount', 0 ] }, 0 ] }
							}
						}
					],
					total: [ { $count: 'total' } ]
				}
			}
		])
	)[0];
	const totalCount = data.total.length ? data.total[0].total : 0;
	if (_id && !totalCount) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}
	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.DATA_FETCHED_SUCCESSFULLY, { items: data.data, totalCount });
};

/**
 * Handles follow or unfollow a user.
 * @param payload
 * @returns
 */
export const followUser = async (payload: any) => {
	const { userId } = payload;

	if (userId.toString() === payload.user._id.toString()) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.CAN_NOT_FOLLOW_YOURSELF, ERROR_TYPES.BAD_REQUEST);
	}

	const followTo = await dbService.findOne(UserModel, { _id: userId, ...USER_VALIDATION_CHECK_WITH_ROLE });
	if (!followTo) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}

	const alreadyFollowing = await dbService.findOne(followModel, { to: userId, by: payload.user._id });

	if (payload.type === FOLLOW_TYPE.follow) {
		if (alreadyFollowing) {
			if (alreadyFollowing.requested) {
				throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.ALREADY_FOLLOW_REQUESTED, ERROR_TYPES.BAD_REQUEST);
			}
			throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.ALREADY_FOLLOWING, ERROR_TYPES.BAD_REQUEST);
		}

		const newFollow = {
			to: userId,
			by: payload.user._id,
			...(followTo.privateAccount ? { requested: true } : { approvedAt: new Date() })
		};
		await dbService.create(followModel, newFollow);
		// send notification
		const replacementArray = [ { base: '{{fromUser}}', replacement: payload.user.name } ];
		if (followTo.privateAccount) {
			// send notification for request
			await saveSingleNotification({
				userId: followTo._id,
				type: IN_APP_NOTIFICATION_TYPE.FOLLOW_REQUEST,
				deviceToken: followTo.deviceToken,
				senderId: payload.user._id,
				title: NOTIFICATION_CONTENT.FOLLOW_REQUEST.TITLE,
				body: NOTIFICATION_CONTENT.FOLLOW_REQUEST.BODY,
				replacementArray
			});
		} else {
			// send notification for follow
			await saveSingleNotification({
				userId: followTo._id,
				type: IN_APP_NOTIFICATION_TYPE.FOLLOW,
				deviceToken: followTo.deviceToken,
				senderId: payload.user._id,
				title: NOTIFICATION_CONTENT.FOLLOW.TITLE,
				body: NOTIFICATION_CONTENT.FOLLOW.BODY,
				replacementArray
			});
		}
		return createSuccessResponse(payload?.user?.languagePreference, followTo.privateAccount ? RESPONSE_MESSAGES.FOLLOW_REQUEST_SUCCESS : RESPONSE_MESSAGES.FOLLOW_SUCCESS, { userId, requested: followTo.privateAccount });
	}

	if (!alreadyFollowing) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.NOT_FOLLOWING, ERROR_TYPES.BAD_REQUEST);
	}
	await dbService.deleteOne(followModel, { to: userId, by: payload.user._id });

	return createSuccessResponse(payload?.user?.languagePreference, followTo.privateAccount ? RESPONSE_MESSAGES.UNFOLLOW_REQUEST_SUCCESS : RESPONSE_MESSAGES.UNFOLLOW_SUCCESS, { userId, requested: followTo.privateAccount });
};

/**
 * Approves a follow request of a user.
 * @param payload
 * @returns
 */
export const approvedFollowRequest = async (payload: any) => {
	const { userId, type } = payload;

	const followRequest = await dbService.findOne(followModel, { to: payload.user._id, by: userId, requested: true });
	if (!followRequest) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.FOLLOW_REQUEST_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}

	const followedBy = await dbService.findOne(UserModel, { _id: userId, ...USER_VALIDATION_CHECK_WITH_ROLE });
	if (!followedBy) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}

	if (type) {
		await dbService.findOneAndUpdate(followModel, { _id: followRequest._id }, { $set: { requested: false, approvedAt: new Date() } });
		// send notification for accepteing request
		await saveSingleNotification({
			userId: followedBy._id,
			type: IN_APP_NOTIFICATION_TYPE.FOLLOW_REQUEST_ACCEPTED,
			deviceToken: followedBy.deviceToken,
			senderId: payload.user._id,
			title: NOTIFICATION_CONTENT.FOLLOW_REQUEST_ACCEPTED.TITLE,
			body: NOTIFICATION_CONTENT.FOLLOW_REQUEST_ACCEPTED.BODY,
			replacementArray: [ { base: '{{fromUser}}', replacement: payload.user.name } ]
		});
		return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.FOLLOW_REQUEST_APPROVED, { userId, accepted: true });
	}
	await dbService.deleteOne(followModel, { _id: followRequest._id });

	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.FOLLOW_REQUEST_REJECTED, { userId, accepted: false });
};

/**
 * Blocks or unblocks a user.
 * @param payload - Object containing userId and type.
 * @returns - Success response with blocked userId or error response if user is not found or already blocked/unblocked.
 */
export const blockUser = async (payload: any) => {
	const { userId, type } = payload;

	const blockedUser = await dbService.findOne(UserModel, { _id: userId, ...USER_VALIDATION_CHECK_WITH_ROLE });
	if (!blockedUser) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}
	// check already blocked
	const alreadyBlocked = await dbService.findOne(blockModel, { by: payload.user._id, to: userId });
	if (type) {
		if (alreadyBlocked) {
			throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_ALREADY_BLOCKED, ERROR_TYPES.DATA_NOT_FOUND);
		}
		const newBlock = {
			to: userId,
			by: payload.user._id
		};
		await dbService.create(blockModel, newBlock);
		// remove follower
		await dbService.deleteMany(followModel, {
			$or: [
				{ to: userId, by: payload.user._id },
				{ by: userId, to: payload.user._id }
			]
		});
		return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.SUCCESS, { userId });
	}
	if (!alreadyBlocked) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_NOT_BLOCKED, ERROR_TYPES.DATA_NOT_FOUND);
	}
	await dbService.deleteOne(blockModel, { by: payload.user._id, to: userId });
	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.SUCCESS, { userId });
};

/**
 * Fetches the list of blocked users from the database.
 * @param payload - Object containing query parameters.
 * @returns - Success response with list of blocked users and total count.
 */
export const getBlockedUser = async (payload: any) => {
	const { _id, sortKey, sortOrder, search } = payload;
	const matchCriteria: any = { _id: _id || { $ne: payload.user._id }, ...USER_VALIDATION_CHECK_WITH_ROLE };

	if (search) {
		const searchQuery = { $regex: payload.search, $options: 'i' };
		matchCriteria.$or = [ { name: searchQuery }, { email: searchQuery }, { userName: searchQuery }, { description: searchQuery } ];
	}
	const data = (
		await dbService.aggregate(UserModel, [
			{
				$match: matchCriteria
			},
			{
				$lookup: {
					from: 'blocks',
					as: 'block',
					let: { userId: '$_id' },
					pipeline: [ { $match: { $expr: { $and: [ { $eq: [ '$$userId', '$to' ] }, { $eq: [ payload.user._id, '$by' ] } ] } } } ]
				}
			},
			{
				$unwind: '$block'
			},
			{
				$sort: { [sortKey]: sortOrder }
			},
			{
				$project: {
					_id: 1,
					name: 1,
					email: 1,
					userName: 1,
					description: 1,
					privateAccount: 1,
					'block.createdAt': 1
				}
			},
			{
				$facet: {
					data: [
						{ $skip: payload.skip },
						{ $limit: payload.limit },
						{
							$lookup: {
								from: 'scans',
								localField: '_id',
								foreignField: '_id',
								as: 'profile'
							}
						}
					],
					total: [ { $count: 'total' } ]
				}
			}
		])
	)[0];
	const totalCount = data.total.length ? data.total[0].total : 0;
	if (_id && !totalCount) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}
	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.SUCCESS, { items: data.data, totalCount });
};

/**
 * Reports a user for inappropriate behavior.
 * @param {Object} payload - Object containing userId of the user to report, a description of the report, and a category for the report.
 * @returns {Promise<Object>} Success response if the report is created successfully; throws error if the user is not found.
 */
export const reportUser = async (payload: any) => {
	const { userId, description, category } = payload;
	const user = await dbService.findOne(UserModel, { _id: userId, ...USER_VALIDATION_CHECK_WITH_ROLE });
	if (!user) {
		throw createErrorResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.USER_NOT_FOUND, ERROR_TYPES.DATA_NOT_FOUND);
	}
	const newReport = {
		to: userId,
		by: payload.user._id,
		description,
		category
	};
	await dbService.create(reportModel, newReport);
	return createSuccessResponse(payload?.user?.languagePreference, RESPONSE_MESSAGES.SUCCESS);
};

/**
 * Function to mark active status of user
 * @param {*} payload
 * @returns
 */
export const markUserActiveStatus = async (payload: any, status: boolean) => {
	payload.userId = convertIdToMongooseId(payload.userId);

	const userRooms = (
		await dbService.aggregate(conversationRoomModel, [
			{ $match: { members: { $elemMatch: { status: SOCKET_ROOM_USER_STATUS.ACTIVE, userId: payload.userId } } } },
			{
				$group: {
					_id: null,
					roomIds: { $push: '$_id' }
				}
			}
		])
	)[0];

	if (userRooms?.roomIds?.length) {
		userRooms.roomIds.forEach((roomId: any) => {
			socketConnection.emitInRoom(SOCKET_EVENTS.USER_ONLINE_STATUS, roomId, { userId: payload.userId, status });
		});
	}

	await dbService.findOneAndUpdate(UserModel, { _id: payload.userId, isDeleted: { $ne: true } }, { $set: { isOnline: status } });
};
