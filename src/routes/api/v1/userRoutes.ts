import joiUtils from '../../../utils/joiUtils';
import {
	resetPassword,
	forgotPassword,
	loginUser,
	logoutUser,
	changePassword,
	registerUserViaEmail,
	verifyUserEmail,
	registerUserDetails,
	resetPasswordVerify,
	deletionRequest,
	getUserDetails,
	skipTour,
	selectLanguage,
	getUsers,
	followUser,
	approvedFollowRequest,
	updateUserDetails,
	blockUser,
	getBlockedUser,
	reportUser
} from '../../../controllers/userController';
import { AVAILABLE_AUTHS, GENDERS, LOGIN_TYPE, REGEX, LANGUAGE, RESPONSE_MESSAGES, FOLLOW_TYPE, USER_REPORT_CATEGORIES } from '../../../commons/constants';

const Joi = joiUtils.Joi;

const routes = [
	{
		method: 'POST',
		path: '/v1/user/register/email',
		joiSchemaForSwagger: {
			body: {
				email: Joi.string().required().lowercase().email().description('Email of the user.'),
				languagePreference: Joi.number()
					.optional()
					.valid(...Object.values(LANGUAGE))
					.default(LANGUAGE.ENGLISH)
					.description('Your Preferred language')
					.error(new Error(RESPONSE_MESSAGES.PLEASE_SELECT_VALID_LANGUAGE))
			},
			group: 'User',
			description: 'Route to register a new user using email.',
			model: 'RegisterUserEmail'
		},
		handler: registerUserViaEmail
	},
	{
		method: 'POST',
		path: '/v1/user/email/verify',
		joiSchemaForSwagger: {
			body: {
				emailVerificationToken: Joi.string().required().description('Temporary token of the user.'),
				otp: Joi.string().required().description('OTP from email'),
				languagePreference: Joi.number()
					.optional()
					.valid(...Object.values(LANGUAGE))
					.default(LANGUAGE.ENGLISH)
					.description('Your Preferred language')
					.error(new Error(RESPONSE_MESSAGES.PLEASE_SELECT_VALID_LANGUAGE))
			},
			group: 'User',
			description: 'Route to register a new user using email.',
			model: 'UserEmailVerify'
		},
		handler: verifyUserEmail
	},
	{
		method: 'POST',
		path: '/v1/user/register',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			body: {
				name: Joi.string().required().description('Name of the user.'),
				dob: Joi.date().optional().description('Date of birth of the user.'),
				password: Joi.string().regex(REGEX.PASSWORD).required().description('Password for the user.').error(new Error('Password is not strong enough !')),
				gender: Joi.number()
					.required()
					.valid(...Object.values(GENDERS))
					.description('Gender of the user.')
					.error(new Error('Geneder is invalid !')),
				latestUpdates: Joi.boolean().optional().default(false).description('Latest updates of the user.'),
				languagePreference: Joi.number()
					.optional()
					.valid(...Object.values(LANGUAGE))
					.default(LANGUAGE.ENGLISH)
					.description('Your Preferred language')
					.error(new Error(RESPONSE_MESSAGES.PLEASE_SELECT_VALID_LANGUAGE)),
				userName: Joi.string()
					.optional()
					.pattern(/^[a-zA-Z0-9._-]{3,30}$/)
					.description('User name of the user.'),
				description: Joi.string().optional().description('Description of the user.'),
				privateAccount: Joi.boolean().optional().default(false).description('Private account of the user.'),
				deviceToken: Joi.string().optional().description('Device token of the user.'),
				address: Joi.string().optional().description('Address of the user.'),
				tags: Joi.array().optional().items(Joi.string()).default([]).description('Tags of the user.'),
				link: Joi.string().optional().description('Link of the user.')
			},
			group: 'User',
			description: 'Route to register a new user.',
			model: 'RegisterUser'
		},
		handler: registerUserDetails
	},
	{
		method: 'PUT',
		path: '/v1/user/register',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			body: {
				name: Joi.string().optional().description('Name of the user.'),
				dob: Joi.date().optional().description('Date of birth of the user.'),
				gender: Joi.number()
					.optional()
					.valid(...Object.values(GENDERS))
					.description('Gender of the user.')
					.error(new Error('Geneder is invalid !')),
				userName: Joi.string()
					.optional()
					.pattern(/^[a-zA-Z0-9._-]{3,30}$/)
					.description('User name of the user.'),
				description: Joi.string().optional().description('Description of the user.'),
				privateAccount: Joi.boolean().optional().default(false).description('Private account of the user.'),
				deviceToken: Joi.string().optional().description('Device token of the user.'),
				address: Joi.string().optional().description('Address of the user.'),
				tags: Joi.array().optional().items(Joi.string()).default([]).description('Tags of the user.'),
				link: Joi.string().optional().description('Link of the user.'),
				profilePicture: Joi.string().optional().description('Profile picture of the user.')
			},
			group: 'User',
			description: 'Route to register a new user.',
			model: 'UpdateUserDetails'
		},
		auth: AVAILABLE_AUTHS.USER_WITH_DATA_RELAXATION,
		handler: updateUserDetails
	},
	{
		method: 'POST',
		path: '/v1/user/skipTour',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			group: 'User',
			description: 'Route to skip user tour.',
			model: 'skipHelpTour'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: skipTour
	},
	{
		method: 'GET',
		path: '/v1/user/details',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			group: 'User',
			description: 'Route to fetch user details.',
			model: 'GetUserDetails'
		},
		auth: AVAILABLE_AUTHS.ADMIN_OR_USER,
		handler: getUserDetails
	},
	{
		method: 'POST',
		path: '/v1/user/login',
		joiSchemaForSwagger: {
			body: {
				deviceToken: Joi.string().optional().description('Device token'),
				languagePreference: Joi.number()
					.optional()
					.valid(...Object.values(LANGUAGE))
					.default(LANGUAGE.ENGLISH)
					.description('Your Preferred language')
					.error(new Error(RESPONSE_MESSAGES.PLEASE_SELECT_VALID_LANGUAGE)),
				type: Joi.number().valid(LOGIN_TYPE.GOOGLE, LOGIN_TYPE.NORMAL, LOGIN_TYPE.APPLE, LOGIN_TYPE.FACEBOOK).required().description('Login type').error(new Error('type is invalid !')),
				appleToken: Joi.string().when('type', {
					is: LOGIN_TYPE.APPLE,
					then: Joi.required().description('Apple token is required for Apple login'),
					otherwise: Joi.forbidden()
				}),
				googleToken: Joi.string().when('type', {
					is: LOGIN_TYPE.GOOGLE,
					then: Joi.required().description('Google token is required for Google login'),
					otherwise: Joi.forbidden()
				}),
				facebookToken: Joi.string().when('type', {
					is: LOGIN_TYPE.FACEBOOK,
					then: Joi.required().description('Facebook token is required for Social login'),
					otherwise: Joi.forbidden()
				}),
				email: Joi.string()
					.when('type', {
						is: LOGIN_TYPE.NORMAL,
						then: Joi.required().description('Email is required for NORMAL login'),
						otherwise: Joi.forbidden()
					})
					.lowercase(),
				password: Joi.string().when('type', {
					is: LOGIN_TYPE.NORMAL,
					then: Joi.required().description('Password is required for NORMAL login'),
					otherwise: Joi.forbidden()
				})
			},
			group: 'User',
			description: 'Route to login a user.',
			model: 'LoginUser'
		},
		handler: loginUser
	},
	{
		method: 'POST',
		path: '/v1/user/forgotPassword',
		joiSchemaForSwagger: {
			body: {
				languagePreference: Joi.number()
					.optional()
					.valid(...Object.values(LANGUAGE))
					.default(LANGUAGE.ENGLISH)
					.description('Your Preferred language')
					.error(new Error(RESPONSE_MESSAGES.PLEASE_SELECT_VALID_LANGUAGE)),
				email: Joi.string().required().email().description('Email of the user.')
			},
			group: 'User',
			description: 'Route to initiate forgot password process.',
			model: 'ForgotPassword'
		},
		handler: forgotPassword
	},
	{
		method: 'POST',
		path: '/v1/user/forgotPassword/verify',
		joiSchemaForSwagger: {
			body: {
				languagePreference: Joi.number()
					.optional()
					.valid(...Object.values(LANGUAGE))
					.default(LANGUAGE.ENGLISH)
					.description('Your Preferred language')
					.error(new Error('Language is not valid')),
				resetToken: Joi.string().required().description('Temporary token of the user.'),
				otp: Joi.string().required().description('OTP from email')
			},
			group: 'User',
			description: 'Route to initiate forgot password process.',
			model: 'ForgotPasswordVerify'
		},
		handler: resetPasswordVerify
	},
	{
		method: 'POST',
		path: '/v1/user/resetPassword',
		joiSchemaForSwagger: {
			body: {
				languagePreference: Joi.number()
					.optional()
					.valid(...Object.values(LANGUAGE))
					.default(LANGUAGE.ENGLISH)
					.description('Your Preferred language')
					.error(new Error('Language is not valid')),
				resetPasswordToken: Joi.string().required().description('Reset token for changing the password.'),
				newPassword: Joi.string().regex(REGEX.PASSWORD).required().description('New password for the user.').error(new Error('Password is not strong enough !'))
			},
			group: 'User',
			description: 'Route to reset the password for a user.',
			model: 'UserResetPassword'
		},
		handler: resetPassword
	},
	{
		method: 'POST',
		path: '/v1/user/changePassword',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			body: {
				oldPassword: Joi.string().required().description('Old password for the user.'),
				newPassword: Joi.string().regex(REGEX.PASSWORD).required().description('New password for the user.').error(new Error('Password is not strong enough !'))
			},
			group: 'User',
			description: 'Route to changed the password for a user.',
			model: 'UserChangePassword'
		},
		auth: AVAILABLE_AUTHS.ADMIN_OR_USER,
		handler: changePassword
	},
	{
		method: 'POST',
		path: '/v1/user/logout',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			group: 'User',
			description: 'Route to logout a user.',
			model: 'LogoutUser'
		},
		auth: AVAILABLE_AUTHS.ADMIN_OR_USER,
		handler: logoutUser
	},
	{
		method: 'DELETE',
		path: '/v1/user/deletionRequest',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			group: 'User',
			description: 'Route to request account deletion.',
			model: 'UserDeleteRequest'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: deletionRequest
	},
	{
		method: 'PUT',
		path: '/v1/user/selectLanguage',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			body: {
				languagePreference: Joi.number()
					.required()
					.valid(...Object.values(LANGUAGE))
					.description('Your Preferred language')
					.error(new Error(RESPONSE_MESSAGES.PLEASE_SELECT_VALID_LANGUAGE))
			},
			group: 'User',
			description: 'Route to select the Language',
			model: 'UserSelectLanguage'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: selectLanguage
	},
	{
		method: 'GET',
		path: '/v1/user',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				_id: Joi.string().mongoId().optional().description('User ID to fetch specific user details.'),
				userId: Joi.string().mongoId().optional().description('User ID to fetch related user details.'),
				skip: Joi.number().optional().default(0).description('Number of records to skip.'),
				limit: Joi.number().optional().default(10).description('Number of records to return.'),
				search: Joi.string().optional().description('Search term to filter users.'),
				sortKey: Joi.string().default('createdAt').valid('createdAt', 'name').optional().description('Set sort key'),
				sortOrder: Joi.number().default(-1).valid(1, -1).optional().description('Set sort order'),
				isFollower: Joi.boolean().optional().allow(null, '').description('Is user follow you'),
				isFollowing: Joi.boolean().optional().allow(null, '').description('Are you follow user'),
				isRequestedFollower: Joi.boolean().optional().allow(null, '').description('Is user request to follow'),
				isRequestedFollowing: Joi.boolean().optional().allow(null, '').description('You requested follow'),
				postLikeId: Joi.string().mongoId().optional().description('Post like ID to check if user liked the post.')
			},
			group: 'User',
			description: 'Route to fetch user details.',
			model: 'GetUserDetails'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: getUsers
	},
	{
		method: 'POST',
		path: '/v1/user/follow',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			body: {
				userId: Joi.string().mongoId().required().description('User ID to follow/unfollow.'),
				type: Joi.number()
					.valid(...Object.values(FOLLOW_TYPE))
					.required()
					.description('Follow type')
					.error(new Error('type is invalid !'))
			},
			group: 'User',
			description: 'Route to follow/unfollow a user.',
			model: 'FollowUser'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: followUser
	},
	{
		method: 'POST',
		path: '/v1/user/follow/request',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			body: {
				userId: Joi.string().mongoId().required().description('User ID to accept/reject.'),
				type: Joi.boolean().required().description('Follow type').error(new Error('type is invalid !'))
			},
			group: 'User',
			description: 'Route to accept/reject a follow request.',
			model: 'FollowRequest'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: approvedFollowRequest
	},
	{
		method: 'POST',
		path: '/v1/user/block',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			body: {
				userId: Joi.string().mongoId().required().description('User ID to block/unblock.'),
				type: Joi.boolean().required().description('Block type').error(new Error('type is invalid !'))
			},
			group: 'User',
			description: 'Route to block/unblock a user.',
			model: 'BlockUser'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: blockUser
	},
	{
		method: 'GET',
		path: '/v1/user/block',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				_id: Joi.string().mongoId().optional().description('User ID to fetch specific user details.'),
				skip: Joi.number().optional().default(0).description('Number of records to skip.'),
				limit: Joi.number().optional().default(10).description('Number of records to return.'),
				search: Joi.string().optional().description('Search term to filter users.'),
				sortKey: Joi.string().default('createdAt').valid('createdAt', 'name').optional().description('Set sort key'),
				sortOrder: Joi.number().default(-1).valid(1, -1).optional().description('Set sort order')
			},
			group: 'User',
			description: 'Route to fetch blocked user details.',
			model: 'GetBlockedUserDetails'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: getBlockedUser
	},
	{
		method: 'POST',
		path: '/v1/user/report',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			body: {
				userId: Joi.string().mongoId().required().description('User ID to report.'),
				category: Joi.number()
					.required()
					.description('report category')
					.valid(...Object.values(USER_REPORT_CATEGORIES))
					.error(new Error('category is invalid !')),
				description: Joi.string().required().description('Report description.')
			},
			group: 'User',
			description: 'Route to report a user.',
			model: 'ReportUser'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: reportUser
	}
];

export default routes;
