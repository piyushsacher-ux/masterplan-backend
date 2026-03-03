import joiUtils from '../../../utils/joiUtils';
import { generateKey, getSecret } from '../../../controllers/secretController';
import { AVAILABLE_AUTHS } from '../../../commons/constants';

const Joi = joiUtils.Joi;

const routes = [
    {
        method: 'POST',
        path: '/v1/generateKey',
        joiSchemaForSwagger: {
            body: {
                clientId: Joi.string().required().description('Client Id'),
                projectName: Joi.string().required().description('Project Name'),
                requestApiKey: Joi.string().required().description('Request Api Key')
            },
            group: 'GenerateKey',
            description: 'Route to generate key.',
            model: 'GenerateKey'
        },
        //auth: AVAILABLE_AUTHS.USER,
        handler: generateKey
    },
    {
        method: 'GET',
        path: '/v1/secret/:hash',
        joiSchemaForSwagger: {
            params: {
                hash: Joi.string().required().description('The JWT token hash representing the encrypted secret.')
            },
            group: 'Secret',
            description: 'Route to decrypt and get data using the JWT hash.',
            model: 'GetSecret'
        },
        auth: AVAILABLE_AUTHS.USER,
        handler: getSecret
    }
];

export default routes;
