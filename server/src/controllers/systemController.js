import { createRequire } from 'node:module';
import { config } from '../utils/config.js';
import { capabilities } from '../services/imageService.js';
import { SCHEMA_VERSION, ITAG_FORMAT_VERSION, APP_VERSION } from '../../../shared/schemas/constants.js';

const require = createRequire(import.meta.url);
const pkg = require('../../package.json');

export function health(req, res) {
  res.json({ status: 'ok', uptime: Math.round(process.uptime()), time: new Date().toISOString() });
}

export function version(req, res) {
  res.json({
    app: APP_VERSION,
    server: pkg.version,
    schemaVersion: SCHEMA_VERSION,
    itagFormatVersion: ITAG_FORMAT_VERSION,
    node: process.version,
  });
}

export function getConfig(req, res) {
  res.json({
    limits: { maxUploadBytes: config.maxUploadBytes, maxPixels: config.maxPixels, maxOutputSide: config.maxOutputSide },
    capabilities: capabilities(),
    endpoints: ['/api/health', '/api/version', '/api/config', '/api/process-image', '/api/generate-thumbnail'],
  });
}
