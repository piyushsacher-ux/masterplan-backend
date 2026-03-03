import mongoose, { Schema } from 'mongoose';
import { FEED_VISIBILITY, POST_TYPE } from '../commons/constants';

const PostSchema: Schema = new Schema(
	{
		userId: { type: mongoose.Types.ObjectId, ref: 'users', required: true },
		caption: { type: String },
		hashtags: [ String ],
		media: [ String ],
		taggedUserIds: [ { type: Schema.Types.ObjectId, ref: 'users', required: true } ],
		visibility: { type: Number, enum: Object.values(FEED_VISIBILITY), default: FEED_VISIBILITY.EVERYONE },
		isDeleted: { type: Boolean, default: false },
		postType: { type: Number, enum: Object.values(POST_TYPE), default: POST_TYPE.POST },
		hideComments: { type: Boolean },
		hideLikes: { type: Boolean },
		hideShares: { type: Boolean },
		location: {
			type: {
				type: String,
				default: 'Point'
			},
			coordinates: [ Number ]
		},
		address: { type: String }
	},
	{
		timestamps: true,
		versionKey: false,
		collection: 'posts'
	}
);

export default mongoose.model<any>('posts', PostSchema);
