const env = require('../config/env');

/**
 * Central Express error-handling middleware returning { message, errors? }.
 */
function errorHandler(err, _req, res, _next) {
  if (err.isOperational) {
    const body = { message: err.message };
    if (err.errors && err.errors.length > 0) {
      body.errors = err.errors;
    }
    return res.status(err.statusCode).json(body);
  }

  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return res.status(400).json({
      message: errors[0]?.message || 'Validation failed',
      errors,
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid identifier format' });
  }

  if (err.code === 11000) {
    return res.status(409).json({ message: 'Resource already exists' });
  }

  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }

  if (env.nodeEnv !== 'test') {
    console.error(err);
  }

  return res.status(500).json({ message: 'Internal server error' });
}

module.exports = errorHandler;
