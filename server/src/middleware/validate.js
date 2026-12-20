const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

/**
 * Convert express-validator errors into a consistent 400 AppError.
 */
function validateRequest(req, _res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  const errors = result.array({ onlyFirstError: true }).map((err) => ({
    field: err.path || err.param,
    message: err.msg,
  }));

  return next(new AppError(400, errors[0]?.message || 'Validation failed', errors));
}

module.exports = validateRequest;
