import { AI_SETTINGS_TYPE, AVAILABLE_WEBHOOK_AUTHS } from '../../../commons/constants';
import { updateAISettings } from '../../../controllers/aiSettingsController';
import joiUtils from '../../../utils/joiUtils';

const Joi = joiUtils.Joi;
const routes = [
	{
		method: 'PUT',
		path: '/v1/aiSettings/url',
		joiSchemaForSwagger: {
			headers: {
				authorization: Joi.string().required().description('AI access Key.')
			},
			body: {
				url: Joi.string().required().description('AI model url.'),
				type: Joi.number()
					.required()
					.valid(...Object.values(AI_SETTINGS_TYPE))
					.description('AI model type.')
			},
			group: 'AISettings',
			description: 'Route to update ai settings.',
			model: 'updateAISettings'
		},
		authWebhook: AVAILABLE_WEBHOOK_AUTHS.AI,
		handler: updateAISettings
	}
];

export default routes;
