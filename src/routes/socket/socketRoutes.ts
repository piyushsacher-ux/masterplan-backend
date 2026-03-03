import joiUtils from '../../utils/joiUtils';
import { SOCKET_EVENTS } from '../../commons/socketHelpers';
import { CHAT_TYPE, MESSAGE_TYPES } from '../../commons/constants';
import { createRoom, deleteRoom, getRoom, leaveRoom, updateRoom } from '../../controllers/conversationRoomController';
import { markUserActiveStatus } from '../../controllers/userController';
import { deleteMessage, getRoomConversation, messageSeen, saveMessage } from '../../controllers/conversationController';

const Joi = joiUtils.Joi;

const routes = [
	// {
	// 	action: 'emit',
	// 	eventName: SOCKET_EVENTS.TEST,
	// 	group: 'message',
	// 	description: 'socket event to read message',
	// 	handler: async (payload:any) => console.log('Test', payload)
	// },
	{
		action: 'on',
		eventName: SOCKET_EVENTS.CREATE_ROOM,
		joiSchemaForSocket: {
			groupName: Joi.alternatives()
				.conditional('type', {
					is: CHAT_TYPE.GROUP,
					then: Joi.string().required(),
					otherwise: Joi.forbidden()
				})
				.description('Room name'),
			groupImage: Joi.alternatives()
				.conditional('type', {
					is: CHAT_TYPE.GROUP,
					then: Joi.string().optional(),
					otherwise: Joi.forbidden()
				})
				.description('Group image URL'),
			type: Joi.number().valid(CHAT_TYPE.ONE_TO_ONE, CHAT_TYPE.GROUP).required().description('Chat type: Personal/Group'),
			members: Joi.array().items(Joi.string().mongoId().required()).min(2).required().description('Array of members')
		},
		group: 'message',
		description: 'socket event to get room.',
		handler: createRoom
	},
	{
		action: 'on',
		eventName: SOCKET_EVENTS.UPDATE_ROOM,
		joiSchemaForSocket: {
			groupName: Joi.string().optional().description('Room name'),
			roomId: Joi.string().mongoId().required().description('Room id'),
			groupImage: Joi.string().optional().description('Group image URL'),
			members: Joi.array().items(Joi.string().mongoId().required()).min(1).required().description('Array of members')
		},
		group: 'message',
		description: 'socket event to get room.',
		handler: updateRoom
	},
	{
		action: 'on',
		eventName: SOCKET_EVENTS.DELETE_ROOM,
		joiSchemaForSocket: {
			roomId: Joi.string().mongoId().required().description('Room id')
		},
		group: 'message',
		description: 'socket event to get room.',
		handler: deleteRoom
	},
	{
		action: 'on',
		eventName: SOCKET_EVENTS.GET_ROOMS,
		joiSchemaForSocket: {
			roomId: Joi.string().mongoId().optional().description('Room id.'),
			searchString: Joi.string().optional().description('Search string'),
			sortDirection: Joi.number().valid(1, -1).default(-1).description('Sort direction'),
			sortKey: Joi.string().optional().valid('createdAt').default('createdAt').description('Sort key'),
			skip: Joi.number().optional().min(0).default(0).description('Skip'),
			limit: Joi.number().optional().min(0).default(10).description('Limit')
		},
		group: 'message',
		description: 'socket event to get room.',
		handler: getRoom
	},
	{
		action: 'on',
		eventName: SOCKET_EVENTS.LEAVE_ROOM,
		joiSchemaForSocket: {
			roomId: Joi.string().mongoId().optional().description('Room id.')
		},
		group: 'message',
		description: 'socket event to get room.',
		handler: leaveRoom
	},
	{
		action: 'on',
		eventName: SOCKET_EVENTS.SEND_MESSAGE,
		joiSchemaForSocket: {
			roomId: Joi.string().mongoId().required().description('Room id'),
			replyMessageId: Joi.string().mongoId().optional().description('Reply Id'),
			message: Joi.alternatives()
				.conditional('messageType', {
					is: MESSAGE_TYPES.TEXT,
					then: Joi.string().required(),
					otherwise: Joi.forbidden()
				})
				.description('Message'),
			fileName: Joi.alternatives()
				.conditional('messageType', {
					is: MESSAGE_TYPES.DOCUMENT,
					then: Joi.string().required(),
					otherwise: Joi.forbidden()
				})
				.description('File name'),
			fileUrl: Joi.alternatives()
				.conditional('messageType', {
					is: MESSAGE_TYPES.DOCUMENT,
					then: Joi.string().required(),
					otherwise: Joi.forbidden()
				})
				.description('File url'),
			messageType: Joi.number()
				.valid(...Object.values(MESSAGE_TYPES))
				.default(MESSAGE_TYPES.TEXT)
				.required()
		},
		group: 'message',
		description: 'socket event to send message.',
		handler: saveMessage
	},
	{
		action: 'on',
		eventName: SOCKET_EVENTS.MESSAGE_SEEN,
		joiSchemaForSocket: {
			roomId: Joi.string().mongoId().required().description('Room id')
		},
		group: 'message',
		description: 'socket event to read message',
		handler: messageSeen
	},
	{
		action: 'on',
		eventName: SOCKET_EVENTS.MESSAGE_DELETE,
		joiSchemaForSocket: {
			roomId: Joi.string().mongoId().required().description('Room id'),
			conversationId: Joi.string().mongoId().required().description('Message id')
		},
		group: 'message',
		description: 'socket event to delete message',
		handler: deleteMessage
	},
	{
		action: 'on',
		eventName: SOCKET_EVENTS.GET_MESSAGES,
		joiSchemaForSocket: {
			roomId: Joi.string().mongoId().required().description('Room Id'),
			skip: Joi.number().optional().min(0).default(0).description('Skip'),
			limit: Joi.number().optional().min(0).default(10).description('Limit'),
			sortDirection: Joi.number().valid(1, -1).default(-1).optional().description('Sort Key'),
			sortKey: Joi.string().optional().valid('createdAt').default('createdAt').description('Sort key')
		},
		group: 'message',
		description: 'socket event to fetch messages.',
		handler: getRoomConversation
	}
];

export default routes;
