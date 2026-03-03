// import * as adminRoutes from './v1/adminRoutes';
import * as userRoutes from './v1/userRoutes';
import * as fileRoutes from './v1/fileRoutes';
import * as scanRoutes from './v1/scansRoutes';
import * as fitRoutes from './v1/fitRoutes';
import * as adminRoutes from './v1/adminRoutes';
import * as aiSettingsRoutes from './v1/aiSettingsRoutes';
import * as pushNotificationRoutes from './v1/pushNotificationRoutes';
import * as wardrobeRoutes from './v1/wardrobeRoutes';
import * as postRoutes from './v1/postRoutes';
import * as notificationRoutes from './v1/notificationRoutes';
import * as commentRoutes from './v1/commentRoutes';
import * as closetRoutes from './v1/closetRoutes';
import * as searchRoutes from './v1/searchRoutes';
import * as secretRoutes from './v1/secretRoutes';

export const routes: any = [
	// ...adminRoutes.default,
	...userRoutes.default,
	...fileRoutes.default,
	...scanRoutes.default,
	...fitRoutes.default,
	...aiSettingsRoutes.default,
	...wardrobeRoutes.default,
	...postRoutes.default,
	...adminRoutes.default,
	...pushNotificationRoutes.default,
	...notificationRoutes.default,
	...commentRoutes.default,
	...closetRoutes.default,
	...searchRoutes.default,
	...secretRoutes.default
];
