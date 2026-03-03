import { hash } from 'crypto';
import { AVAILABLE_AUTHS, FEED_VISIBILITY, POST_TYPE } from '../../../commons/constants';
import { addSharedView, addView, createUserPost, deleteUserPost, getPostByAddress, getPostByHashtag, getUserPost, likePost, updateUserPost } from '../../../controllers/postsController';

import joiUtils from '../../../utils/joiUtils';
import { query } from 'express';

const Joi = joiUtils.Joi;
const routes = [
	{
		method: 'POST',
		path: '/v1/post',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			body: {
				caption: Joi.string().optional().description('caption of the post.'),
				media: Joi.array().items(Joi.string().required()).unique().required().description('media url of the post.').error(new Error('media is invalid !')),
				hashtags: Joi.array().items(Joi.string().required()).unique().optional().description('Hash tags of the post.').error(new Error('hashtags is invalid !')),
				taggedUserIds: Joi.array().items(Joi.string().mongoId().required()).unique().optional().description('Tagged user ids').error(new Error('taggedUserIds is invalid !')),
				visibility: Joi.number()
					.required()
					.valid(...Object.values(FEED_VISIBILITY))
					.default(FEED_VISIBILITY.EVERYONE)
					.description('Visiblity level')
					.error(new Error('visibility is invalid !')),
				postType: Joi.number()
					.optional()
					.valid(...Object.values(POST_TYPE))
					.default(POST_TYPE.POST)
					.description('Post type'),
				hideComments: Joi.boolean().optional().description('Hide comments'),
				hideLikes: Joi.boolean().optional().description('Hide likes'),
				hideShares: Joi.boolean().optional().description('Hide shares'),
				address: Joi.string().optional().description('Address of the post.'),
				location: Joi.object({
					type: Joi.string().optional().valid('Point').default('Point').description('GeoJSON type'),
					coordinates: Joi.array().items(Joi.number().required()).length(2).required().description('Coordinates in [longitude, latitude] format').error(new Error('coordinates is invalid !'))
				})
					.optional()
					.description('Location of the post.')
			},
			group: 'Post',
			description: 'Route to add user post.',
			model: 'AddUserPost'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: createUserPost
	},
	{
		method: 'GET',
		path: '/v1/post',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				_id: Joi.string().mongoId().optional().description('Profile Id'),
				skip: Joi.number().optional().default(0).description('Number of records to skip.'),
				limit: Joi.number().optional().default(10).description('Number of records to limit.'),
				sortKey: Joi.string().default('createdAt').valid('createdAt').optional().description('Set sort key'),
				sortOrder: Joi.number().default(-1).valid(1, -1).optional().description('Set sort order'),
				search: Joi.string().optional().description('Search term to filter posts.'),
				userId: Joi.string().mongoId().optional().description('User Id'),
				isLiked: Joi.boolean().optional().allow(null, '').description('Is user like post'),
				postType: Joi.number()
					.optional()
					.valid(...Object.values(POST_TYPE))
					.default(POST_TYPE.POST)
					.description('Post type'),
				hashTag: Joi.string().optional().description('Hash tag of the post.'),
				address: Joi.string().optional().description('Address of the post.'),
				homeFeed: Joi.boolean().optional().default(false).description('Home feed posts.')
			},
			group: 'Post',
			description: 'Route to get user post.',
			model: 'GetUserPost'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: getUserPost
	},
	{
		method: 'PUT',
		path: '/v1/post/:_id',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			params: {
				_id: Joi.string().mongoId().required().description('Post Id')
			},
			body: {
				caption: Joi.string().optional().description('caption of the post.'),
				media: Joi.array().items(Joi.string()).optional().description('media url of the post.'),
				hashtags: Joi.array().items(Joi.string()).optional().description('Hash tags of the post.'),
				taggedUserIds: Joi.array().items(Joi.string().mongoId().required()).optional().description('Tagged user ids'),
				visibility: Joi.number()
					.required()
					.valid(...Object.values(FEED_VISIBILITY))
					.description('Visiblity level'),
				hideComments: Joi.boolean().optional().description('Hide comments'),
				hideLikes: Joi.boolean().optional().description('Hide likes'),
				hideShares: Joi.boolean().optional().description('Hide shares'),
				address: Joi.string().optional().description('Address of the post.'),
				location: Joi.object({
					type: Joi.string().optional().valid('Point').default('Point').description('GeoJSON type'),
					coordinates: Joi.array().items(Joi.number().required()).length(2).required().description('Coordinates in [longitude, latitude] format').error(new Error('coordinates is invalid !'))
				})
					.optional()
					.description('Location of the post.')
			},
			group: 'Post',
			description: 'Route to update user post.',
			model: 'updateUserPost'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: updateUserPost
	},
	{
		method: 'DELETE',
		path: '/v1/post/:_id',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			params: {
				_id: Joi.string().mongoId().required().description('Id of the user.')
			},
			group: 'Post',
			description: 'Route to user post.',
			model: 'deleteUserPost'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: deleteUserPost
	},
	{
		method: 'POST',
		path: '/v1/post/like/:postId',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			params: {
				postId: Joi.string().mongoId().required().description('Post Id')
			},
			group: 'Post',
			description: 'Route to like user post.',
			model: 'likeUserPost'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: likePost
	},
	{
		method: 'POST',
		path: '/v1/post/view/:postId',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			params: {
				postId: Joi.string().mongoId().required().description('Post Id')
			},
			group: 'Post',
			description: 'Route to view user post.',
			model: 'viewUserPost'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: addView
	},
	{
		method: 'POST',
		path: '/v1/post/share/:postId',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			params: {
				postId: Joi.string().mongoId().required().description('Post Id')
			},
			group: 'Post',
			description: 'Route to share user post.',
			model: 'shareUserPost'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: addSharedView
	},
	{
		method: 'GET',
		path: '/v1/post/hashtag/',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				search: Joi.string().required().description('Hashtag')
			},
			group: 'Post',
			description: 'Route to get user post.',
			model: 'GetUserPostCountByHashtag'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: getPostByHashtag
	},
	{
		method: 'GET',
		path: '/v1/post/address/',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				search: Joi.string().required().description('Address')
			},
			group: 'Post',
			description: 'Route to get user post.',
			model: 'GetUserPostByAddress'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: getPostByAddress
	}
];

export default routes;
