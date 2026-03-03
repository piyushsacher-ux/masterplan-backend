import { Model, Document, FilterQuery, UpdateQuery, QueryOptions, ProjectionType } from 'mongoose';

interface DbService {
	create: <T extends Document>(model: Model<T>, payload: Partial<T>) => Promise<T>;
	insertMany: <T extends Document>(model: Model<T>, payload: Partial<T>[]) => Promise<T[]>;
	find: <T extends Document>(model: Model<T>, criteria: FilterQuery<T>, projection?: ProjectionType<T>) => Promise<T[]>;
	findPagination: <T extends Document>(model: Model<T>, criteria: FilterQuery<T>, projection?: ProjectionType<T>, sort?: any, skip?: number, limit?: number) => Promise<T[]>;
	findOne: <T extends Document>(model: Model<T>, criteria: FilterQuery<T>, projection?: ProjectionType<T>) => Promise<T | null>;
	findOneAndUpdate: <T extends Document>(model: Model<T>, criteria: FilterQuery<T>, dataToUpdate: UpdateQuery<T>, options?: QueryOptions) => Promise<T | null>;
	updateOne: <T extends Document>(model: Model<T>, criteria: FilterQuery<T>, payload: Partial<T>) => Promise<T | null>;
	updateMany: <T extends Document>(model: Model<T>, criteria: FilterQuery<T>, dataToUpdate: UpdateQuery<T>) => Promise<void>;
	deleteOne: <T extends Document>(model: Model<T>, criteria: FilterQuery<T>) => Promise<void>;
	findOneAndDelete: <T extends Document>(model: Model<T>, criteria: FilterQuery<T>) => Promise<T | null>;
	deleteMany: <T extends Document>(model: Model<T>, criteria: FilterQuery<T>) => Promise<void>;
	aggregate: <T extends Document>(model: Model<T>, query: any[]) => Promise<any[]>;
	findOneWithPopulate: <T extends Document>(model: Model<T>, criteria: FilterQuery<T>, populatedKey: string, projection?: ProjectionType<T>, options?: QueryOptions) => Promise<T | null>;
	count: <T extends Document>(model: Model<T>, criteria: FilterQuery<T>) => Promise<number>;
}

const dbService: DbService = {
	create: async <T extends Document>(model: Model<T>, payload: Partial<T>): Promise<T> => {
		return await new model(payload).save();
	},

	insertMany: async <T extends Document>(model: Model<T>, payload: Partial<T>[]): Promise<T[]> => {
		return (await model.insertMany(payload)) as unknown as T[];
	},

	find: async <T extends Document>(model: Model<T>, criteria: FilterQuery<T>, projection: ProjectionType<T> = {}): Promise<T[]> => {
		return (await model.find(criteria, projection).lean()) as T[];
	},

	findPagination: async <T extends Document>(model: Model<T>, criteria: FilterQuery<T>, projection: ProjectionType<T> = {}, sort: any = { _id: -1 }, skip: number = 0, limit: number = 0): Promise<T[]> => {
		return (await model.find(criteria, projection).sort(sort).skip(skip).limit(limit).lean()) as T[];
	},

	findOne: async <T extends Document>(model: Model<T>, criteria: FilterQuery<T>, projection: ProjectionType<T> = {}): Promise<T | null> => {
		return (await model.findOne(criteria, projection).lean()) as T | null;
	},

	updateOne: async <T extends Document>(model: Model<T>, criteria: FilterQuery<T>, payload: Partial<T>): Promise<T | null> => {
		return (await model.updateOne(criteria, payload).lean()) as unknown as T | null;
	},

	findOneAndUpdate: async <T extends Document>(model: Model<T>, criteria: FilterQuery<T>, dataToUpdate: UpdateQuery<T>, options: QueryOptions = { new: true }): Promise<T | null> => {
		return (await model.findOneAndUpdate(criteria, dataToUpdate, options).lean()) as T | null;
	},

	findOneAndDelete: async <T extends Document>(model: Model<T>, criteria: FilterQuery<T>): Promise<T | null> => {
		return (await model.findOneAndDelete(criteria)) as T | null;
	},

	updateMany: async <T extends Document>(model: Model<T>, criteria: FilterQuery<T>, dataToUpdate: UpdateQuery<T>): Promise<void> => {
		await model.updateMany(criteria, dataToUpdate).lean();
	},

	deleteOne: async <T extends Document>(model: Model<T>, criteria: FilterQuery<T>): Promise<void> => {
		await model.deleteOne(criteria);
	},

	deleteMany: async <T extends Document>(model: Model<T>, criteria: FilterQuery<T>): Promise<void> => {
		await model.deleteMany(criteria);
	},

	aggregate: async <T extends Document>(model: Model<T>, query: any[]): Promise<any[]> => {
		return await model.aggregate(query);
	},

	findOneWithPopulate: async <T extends Document>(model: Model<T>, criteria: FilterQuery<T>, populatedKey: string, projection: ProjectionType<T> = {}, options: QueryOptions = { lean: true }): Promise<T | null> => {
		return await model.findOne(criteria, projection, options).populate(populatedKey);
	},

	count: async <T extends Document>(model: Model<T>, criteria: FilterQuery<T>): Promise<number> => {
		return await model.countDocuments(criteria).lean();
	}
};

export default dbService;
