import OpenAI from 'openai';
import CONFIG from '../config';
import { STATIC_CLOTH_DATA, CLOTH_ANALYISER_PROMPT } from '../commons/constants';

const openai = new OpenAI({
	apiKey: CONFIG.OPENAI_API_KEY
});
export const openAiGarmentAnalysis = async (payload: any) => {
	if (CONFIG.IS_DUMMY_DATA_FOR_GARMENT_ANALYSIS) return STATIC_CLOTH_DATA;

	let openAiResponse: any;

	let response;

	try {
		response = await openai.chat.completions.create({
			model: 'gpt-4o', // <-- use the new model
			messages: [
				{
					role: 'user',
					content: [
						{
							type: 'text',
							text: CLOTH_ANALYISER_PROMPT
						},
						{
							type: 'image_url',
							image_url: {
								url: `data:image/jpeg;base64,${payload.file.buffer.toString('base64')}`
							}
						}
					]
				}
			],
			max_tokens: 1000
		});
	} catch (error) {
		console.error('Error calling OpenAI API:', error);
		throw error;
	}

	const content: any = response.choices[0]?.message?.content;

	const cleanedContent = content.replace(/```json|```/g, '').trim();

	try {
		openAiResponse = JSON.parse(cleanedContent) || {};
	} catch (error) {
		console.error('Error parsing JSON:', error);
		throw error;
	}

	if (!openAiResponse) {
		throw new Error('OpenAI response is empty or invalid.');
	}
	return openAiResponse;
};

export const openAiSimilarTypes = async (payload: any) => {
	if (CONFIG.IS_DUMMY_DATA_FOR_GARMENT_ANALYSIS) return STATIC_CLOTH_DATA.otherTypes;
	const response = await openai.chat.completions.create({
		model: 'gpt-4o',
		messages: [
			{
				role: 'system',
				content: 'You are a fashion assistant. Given a garment type, return a list of 4–6 similar types used in clothing classification. Only return the JSON array.'
			},
			{
				role: 'user',
				content: `Give me similar clothing types for: "${payload.type}". Format the response like:
{
  "similarTypes": ["...", "...", "..."]
}`
			}
		],
		max_tokens: 200
	});

	const content: any = response.choices[0]?.message?.content;
	try {
		const cleaned = content.replace(/```json|```/g, '').trim();
		const parsed = JSON.parse(cleaned);
		return parsed.similarTypes;
	} catch (err) {
		console.error('Failed to parse AI response:', err);
		return [];
	}
};
