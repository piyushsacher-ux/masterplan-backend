export const SOCKET_EVENTS = {
	CONNECTION: 'connection',
	ERROR: 'error',
	TEST: 'test',
	DISCONNECT: 'disconnect',
	DEVICE_DATA: 'deviceData',
	DEVICE_STATUS: 'deviceStatus',
	LOCATION_UPDATE: 'locationUpdate',
	USER_ONLINE_STATUS: 'userOnlineStatus',

	// Room
	GET_ROOMS: 'getRooms',
	LEAVE_ROOM: 'leaveRoom',
	CREATE_ROOM: 'createRoom',
	UPDATE_ROOM: 'updateRoom',
	DELETE_ROOM: 'deleteRoom',

	// Conversation
	SEND_MESSAGE: 'sendMessage',
	NEW_MESSAGE: 'newMessage',
	GET_MESSAGES: 'getMessages',
	MESSAGE_SEEN: 'messageSeen',
	MESSAGE_DELETE: 'deleteMessage'
};
