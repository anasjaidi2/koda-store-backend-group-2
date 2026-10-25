function errorMiddleware(err, req, res, next) {
  if (res.headersSent) return next(err);
  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600 ? err.status : 500;
  if (status === 500) console.error('Internal server error:', err.message);
  return res.status(status).json({
    error: {
      code: status === 500 ? 'INTERNAL_ERROR' : err.code || 'REQUEST_ERROR',
      message: status === 500 ? 'Internal server error' : err.message
    }
  });
}
module.exports = errorMiddleware;
