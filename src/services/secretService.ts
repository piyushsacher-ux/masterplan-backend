import jwt from 'jsonwebtoken';
import dbService from './databaseService';
import SecretModel from '../models/secretModel';

const JWT_SECRET = process.env.JWT_SECRET || 'secret';

/**
 * Generates a signed internal token and saves it to the database using dbService.
 * @param clientId 
 * @param projectName 
 * @param requestApiKey 
 * @returns The generated token
 */
export const generateAndSaveToken = async (clientId: string, projectName: string, requestApiKey: string) => {
    try {
        const internalToken = jwt.sign({ clientId, projectName, requestApiKey }, JWT_SECRET);

        await dbService.create(SecretModel, { token: internalToken });

        return internalToken;
    } catch (error) {
        console.log(error);
    }
};

/**
 * Verifies a token and retrieves the original data using dbService.
 * @param hash (The token)
 */
export const verifyAndRetrieveToken = async (hash: string) => {
    try {
        // Verify the JWT
        const decoded: any = jwt.verify(hash, JWT_SECRET);

        // Check if it exists in our records via dbService
        const record = await dbService.findOne(SecretModel, { token: hash });
        if (!record) return null;

        return decoded;
    } catch (error) {
        console.log(error);
    }
};
