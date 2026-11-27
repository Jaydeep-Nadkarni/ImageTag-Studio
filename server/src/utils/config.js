export const config = {
  port: Number(process.env.PORT) || 4174,
  host: process.env.HOST || '127.0.0.1',
  maxUploadBytes: Number(process.env.MAX_UPLOAD_MB || 100) * 1024 * 1024,
  maxPixels: 150_000_000,
  maxOutputSide: 16384,
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((s) => s.trim()),
};
