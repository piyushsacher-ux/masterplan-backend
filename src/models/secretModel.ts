import mongoose, { Schema } from 'mongoose';

const SecretSchema: Schema = new Schema(
    {
        token: { type: String, required: true }
    },
    {
        timestamps: true,
        versionKey: false,
        collection: 'secrets'
    }
);

export default mongoose.model<any>('secrets', SecretSchema);
