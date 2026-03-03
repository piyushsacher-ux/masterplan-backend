'use strict';

import CONFIG from '../config';
import { convertIdToMongooseId, hashPassword } from './utils';
import dbVersionModel from '../models/dbVersionModel';
import { AI_SETTINGS_TYPE, DATABASE_VERSIONS, LENGTH_UNIT, MEASUREMENT_TYPE, USER_ROLE, USER_STATUS, WEIGHT_UNIT } from '../commons/constants';
import scansModel from '../models/scansModel';
import measurementModel from '../models/measurementModel';
import fitModel from '../models/fitModel';
import aiSettingsModel from '../models/aiSettingsModel';
import userModel from '../models/userModel';

/**
 * function to migerate database based on version number.
 */
export const migerateDatabase = async () => {
	let dbVersion = await dbVersionModel.findOne({});

	if (!dbVersion || dbVersion.version < DATABASE_VERSIONS.ONE) {
		const dataToInsert = {
			name: CONFIG.ADMIN_CRED.NAME,
			email: CONFIG.ADMIN_CRED.EMAIL,
			password: await hashPassword(CONFIG.ADMIN_CRED.PASSWORD),
			role: USER_ROLE.ADMIN,
			status: USER_STATUS.ACTIVE,
			isDeleted: false,
			isVerified: true
		};

		await new userModel(dataToInsert).save();

		dbVersion = await dbVersionModel.findOneAndUpdate({}, { $set: { version: DATABASE_VERSIONS.ONE } }, { upsert: true, new: true }).lean();
	}
	if (!dbVersion || dbVersion.version < DATABASE_VERSIONS.TWO) {
		await scansModel.updateMany({}, { $unset: { scansCount: 1, lastScan: 1 } });
		const measurements = await measurementModel
			.find({ type: MEASUREMENT_TYPE.UPDATE })
			.sort({ createdAt: -1 }) // Important for getting latest scan first
			.lean();

		const scansMap: Record<string, { count: number; lastScan: Date }> = {};

		measurements.forEach((item) => {
			const profileId = item.profileId?.toString?.();
			if (!profileId || !item.createdAt) return;

			if (scansMap[profileId]) {
				scansMap[profileId].count += 1;
			} else {
				scansMap[profileId] = {
					count: 1,
					lastScan: item.createdAt
				};
			}
		});

		const bulkUpdate = Object.entries(scansMap)
			.map(([ profileId, data ]) => {
				const objectId = convertIdToMongooseId(profileId);
				if (!objectId) return null;

				return {
					updateOne: {
						filter: { _id: objectId },
						update: {
							$set: {
								scansCount: data.count,
								lastScan: data.lastScan
							}
						}
					}
				};
			})
			.filter(Boolean); // Remove nulls

		if (bulkUpdate.length > 0) {
			await scansModel.bulkWrite(bulkUpdate as any);
		}

		dbVersion = await dbVersionModel.findOneAndUpdate({}, { $set: { version: DATABASE_VERSIONS.TWO } }, { upsert: true, new: true }).lean();
	}
	if (!dbVersion || dbVersion.version < DATABASE_VERSIONS.THREE) {
		const scansId = (await scansModel.find().lean()).map((item: any) => convertIdToMongooseId(item._id));
		await measurementModel.deleteMany({ profileId: { $nin: scansId } });

		dbVersion = await dbVersionModel.findOneAndUpdate({}, { $set: { version: DATABASE_VERSIONS.THREE } }, { upsert: true, new: true }).lean();
	}
	if (!dbVersion || dbVersion.version < DATABASE_VERSIONS.FOUR) {
		await scansModel.updateMany({}, { $set: { weightUnit: WEIGHT_UNIT.KG, lengthUnit: LENGTH_UNIT.CM } });
		await measurementModel.updateMany({}, { $set: { weightUnit: WEIGHT_UNIT.KG, lengthUnit: LENGTH_UNIT.CM } });

		dbVersion = await dbVersionModel.findOneAndUpdate({}, { $set: { version: DATABASE_VERSIONS.FOUR } }, { upsert: true, new: true }).lean();
	}
	if (!dbVersion || dbVersion.version < DATABASE_VERSIONS.FIVE) {
		await scansModel.updateMany(
			{ userId: { $type: 'string' } }, // only target documents where userId is a string
			[
				{
					$set: {
						userId: {
							$convert: {
								input: '$userId',
								to: 'objectId',
								onError: null,
								onNull: null
							}
						}
					}
				}
			]
		);
		await fitModel.updateMany(
			{ userId: { $type: 'string' } }, // only target documents where userId is a string
			[
				{
					$set: {
						userId: {
							$convert: {
								input: '$userId',
								to: 'objectId',
								onError: null,
								onNull: null
							}
						}
					}
				}
			]
		);
		await fitModel.updateMany(
			{ profileId: { $type: 'string' } }, // only target documents where userId is a string
			[
				{
					$set: {
						profileId: {
							$convert: {
								input: '$profileId',
								to: 'objectId',
								onError: null,
								onNull: null
							}
						}
					}
				}
			]
		);

		dbVersion = await dbVersionModel.findOneAndUpdate({}, { $set: { version: DATABASE_VERSIONS.FIVE } }, { upsert: true, new: true }).lean();
	}
	if (!dbVersion || dbVersion.version < DATABASE_VERSIONS.SIX) {
		const aiDefaultUrlsUpdate = [
			{
				updateOne: {
					filter: { type: AI_SETTINGS_TYPE.fitditAI },
					update: {
						$set: {
							url: CONFIG.AI_BASE_URL
						}
					},
					upsert: true
				}
			},
			{
				updateOne: {
					filter: { type: AI_SETTINGS_TYPE.leffaAI },
					update: {
						$set: {
							url: CONFIG.LEFFA_AI_BASE_URL
						}
					},
					upsert: true
				}
			},
			{
				updateOne: {
					filter: { type: AI_SETTINGS_TYPE.measurementAI },
					update: {
						$set: {
							url: CONFIG.AI_MEASURE_URL
						}
					},
					upsert: true
				}
			}
		];
		await aiSettingsModel.bulkWrite(aiDefaultUrlsUpdate as any);
		dbVersion = await dbVersionModel.findOneAndUpdate({}, { $set: { version: DATABASE_VERSIONS.SIX } }, { upsert: true, new: true }).lean();
	}
	// if (!dbVersion || dbVersion.version < DATABASE_VERSIONS.SEVEN) {
	//   const users = await userModel.find({}).lean();
	//   const bulkUpate = []
	//   for(const user of users) {
	//     const randomUserName = `user_${Math.floor(Math.random() * 100000)}`;
	//     bulkUpate.push({
	//       updateOne: {
	//         filter: { _id: user._id },
	//         update: {
	//           $set: {
	//             userName: randomUserName,
	//           },
	//         },
	//       },
	//     });
	//   }
	//   await userModel.bulkWrite(bulkUpate as any);
	//   dbVersion = await dbVersionModel.findOneAndUpdate(
	//     {},
	//     { $set: { version: DATABASE_VERSIONS.SEVEN } },
	//     { upsert: true, new: true }
	//   ).lean();
	// }
};
