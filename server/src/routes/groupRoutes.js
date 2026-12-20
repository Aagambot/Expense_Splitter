const express = require('express');
const { body, param } = require('express-validator');
const groupController = require('../controllers/groupController');
const authenticate = require('../middleware/auth');
const validateRequest = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

router.post(
  '/',
  [body('name').trim().notEmpty().withMessage('Group name is required'), validateRequest],
  groupController.createGroup
);

router.get('/', groupController.listMyGroups);

router.get(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid group ID'), validateRequest],
  groupController.getGroupById
);

router.post(
  '/:id/members',
  [
    param('id').isMongoId().withMessage('Invalid group ID'),
    body('email').trim().isEmail().withMessage('Valid member email is required'),
    validateRequest,
  ],
  groupController.addMember
);

module.exports = router;
