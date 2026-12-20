const express = require('express');
const { body, param } = require('express-validator');
const expenseController = require('../controllers/expenseController');
const authenticate = require('../middleware/auth');
const validateRequest = require('../middleware/validate');

const groupExpenseRouter = express.Router({ mergeParams: true });
const expenseRouter = express.Router();

const expenseBodyValidators = [
  body('description').trim().notEmpty().withMessage('Description is required'),
  body('amount')
    .custom((val) => Number.isInteger(val) && val > 0)
    .withMessage('Amount must be a positive integer in paise'),
  body('paidBy').isMongoId().withMessage('Valid payer ID is required'),
  body('splitType').isIn(['equal', 'exact']).withMessage('Split type must be equal or exact'),
  body('participants')
    .optional()
    .isArray({ min: 1 })
    .withMessage('Participants must be a non-empty array'),
  body('participants.*')
    .optional()
    .isMongoId()
    .withMessage('Each participant must be a valid user ID'),
  body('splits').optional().isArray({ min: 1 }).withMessage('Splits must be a non-empty array'),
  body('splits.*.user')
    .optional()
    .isMongoId()
    .withMessage('Each split user must be a valid user ID'),
  body('splits.*.amount')
    .optional()
    .custom((val) => Number.isInteger(val) && val > 0)
    .withMessage('Each split amount must be a positive integer in paise'),
];

groupExpenseRouter.use(authenticate);

groupExpenseRouter.post(
  '/',
  [
    param('id').isMongoId().withMessage('Invalid group ID'),
    ...expenseBodyValidators,
    validateRequest,
  ],
  expenseController.createExpense
);

groupExpenseRouter.get(
  '/',
  [param('id').isMongoId().withMessage('Invalid group ID'), validateRequest],
  expenseController.listGroupExpenses
);

expenseRouter.use(authenticate);

expenseRouter.put(
  '/:id',
  [
    param('id').isMongoId().withMessage('Invalid expense ID'),
    ...expenseBodyValidators,
    validateRequest,
  ],
  expenseController.updateExpense
);

expenseRouter.delete(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid expense ID'), validateRequest],
  expenseController.deleteExpense
);

module.exports = {
  groupExpenseRouter,
  expenseRouter,
};
