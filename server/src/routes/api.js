import { Router } from 'express';
import { health, version, getConfig } from '../controllers/systemController.js';
import { processImageHandler, thumbnailHandler } from '../controllers/imageController.js';
import { imageUpload, requireFile } from '../middleware/upload.js';

export const apiRouter = Router();

apiRouter.get('/health', health);
apiRouter.get('/version', version);
apiRouter.get('/config', getConfig);
apiRouter.post('/process-image', imageUpload, requireFile, processImageHandler);
apiRouter.post('/generate-thumbnail', imageUpload, requireFile, thumbnailHandler);
