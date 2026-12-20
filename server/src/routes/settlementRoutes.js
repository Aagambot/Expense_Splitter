const express = require('express');
const { body, param } = require('express-validator');
const settlementController = require('../controllers/settlementController');
const authenticate = require('../middleware/auth');
const validateRequest = require('../middleware/validate');

const router = express.Router({ mergeParams: true });

router.use(authenticate);

router.get(
  '/balances',
  [param('id').isMongoId().withMessage('Invalid group ID'), validateRequest],
  settlementController.getGroupBalances
);

router.post(
  '/settlements',
  [
    param('id').isMongoId().withMessage('Invalid group ID'),
    body('from').isMongoId().withMessage('Valid payer (from) ID is required'),
    body('to').isMongoId().withMessage('Valid recipient (to) ID is required'),
    body('amount')
      .custom((val) => Number.isInteger(val) && val > 0)
      .withMessage('Amount must be a positive integer in paise'),
    validateRequest,
  ],
  settlementController.createSettlement
);

module.exports = router;
