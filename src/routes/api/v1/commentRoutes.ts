import { AVAILABLE_AUTHS } from '../../../commons/constants';
import { createComment, deleteUserComment, likeComment, listComment, updateComment } from '../../../controllers/commentController';

import joiUtils from '../../../utils/joiUtils';

const Joi = joiUtils.Joi;
const routes = [
	{
		method: 'POST',
		path: '/v1/comment',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			body: {
				content: Joi.string().optional().description('content of the comment.'),
				media: Joi.string().required().optional().description('media url of the comment.').error(new Error('media is invalid !')),
				hashtags: Joi.array().items(Joi.string().required()).unique().optional().description('Hash tags of the post.').error(new Error('hashtags is invalid !')),
				taggedUserIds: Joi.array().items(Joi.string().mongoId().required()).unique().optional().description('Tagged user ids').error(new Error('taggedUserIds is invalid !')),
				commentId: Joi.string().mongoId().optional().description('Comment Id'),
				postId: Joi.string().mongoId().required().description('Post Id')
			},
			group: 'Comment',
			description: 'Route to add user comment.',
			model: 'AddUserComment'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: createComment
	},
	{
		method: 'GET',
		path: '/v1/comment',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			query: {
				commentId: Joi.string().mongoId().optional().description('parent comment Id'),
				_id: Joi.string().mongoId().optional().description('comment Id'),
				postId: Joi.string().mongoId().required().description('comment Id'),
				skip: Joi.number().optional().default(0).description('Number of records to skip.'),
				limit: Joi.number().optional().default(10).description('Number of records to limit.'),
				userId: Joi.string().mongoId().optional().description('User Id'),
				sortKey: Joi.string().default('createdAt').valid('createdAt').optional().description('Set sort key'),
				sortOrder: Joi.number().default(-1).valid(1, -1).optional().description('Set sort order')
			},
			group: 'Comment',
			description: 'Route to get user comment.',
			model: 'GetComment'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: listComment
	},
	{
		method: 'PUT',
		path: '/v1/comment/:_id',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			params: {
				_id: Joi.string().mongoId().required().description('Post Id')
			},
			body: {
				content: Joi.string().optional().description('content of the comment.'),
				media: Joi.string().required().optional().description('media url of the comment.').error(new Error('media is invalid !')),
				hashtags: Joi.array().items(Joi.string().required()).unique().optional().description('Hash tags of the post.').error(new Error('hashtags is invalid !')),
				taggedUserIds: Joi.array().items(Joi.string().mongoId().required()).unique().optional().description('Tagged user ids').error(new Error('taggedUserIds is invalid !'))
			},
			group: 'Comment',
			description: 'Route to update user comment.',
			model: 'updateComment'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: updateComment
	},
	{
		method: 'DELETE',
		path: '/v1/comment/:_id',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			params: {
				_id: Joi.string().mongoId().required().description('Id of the user.')
			},
			group: 'Comment',
			description: 'Route to delete comment.',
			model: 'deleteUserComment'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: deleteUserComment
	},
	{
		method: 'POST',
		path: '/v1/comment/like/:commentId',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('Your\'s JWT token.')
			},
			params: {
				commentId: Joi.string().mongoId().required().description('comment Id')
			},
			group: 'Comment',
			description: 'Route to like user comment.',
			model: 'CommentUserPost'
		},
		auth: AVAILABLE_AUTHS.USER,
		handler: likeComment
	}
];

export default routes;
