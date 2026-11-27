import multer from 'multer';

export function notFound(req, res) {
  res.status(404).json({ error: { code: 'not_found', message: 'Route not found.' } });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof multer.MulterError) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({ error: { code: err.code.toLowerCase(), message: err.message } });
  }
  const status = err.status >= 400 && err.status < 600 ? err.status : 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    error: {
      code: err.code || (status >= 500 ? 'internal_error' : 'bad_request'),
      message: status >= 500 ? 'Image processing failed.' : err.message,
    },
  });
}
