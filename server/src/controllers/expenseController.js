const Group = require('../models/Group');
const Expense = require('../models/Expense');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { buildValidatedSplits } = require('../services/settlementService');
const { ensureGroupMember } = require('./groupController');

const POPULATE_EXPENSE = [
  { path: 'paidBy', select: 'name email' },
  { path: 'createdBy', select: 'name email' },
  { path: 'splits.user', select: 'name email' },
];

const createExpense = asyncHandler(async (req, res) => {
  const group = await Group.findById(req.params.id);
  if (!group) {
    throw new AppError(404, 'Group not found');
  }

  ensureGroupMember(group, req.user._id);

  const memberIdSet = new Set(group.members.map((m) => String(m)));
  const { description, amount, paidBy, splitType, participants, splits } = req.body;

  if (!memberIdSet.has(String(paidBy))) {
    throw new AppError(400, 'Payer must be a member of the group');
  }

  const validatedSplits = buildValidatedSplits({
    amount,
    splitType,
    participants,
    splits,
    memberIdSet,
  });

  const expense = await Expense.create({
    group: group._id,
    description: description.trim(),
    amount,
    paidBy,
    splitType,
    splits: validatedSplits,
    createdBy: req.user._id,
  });

  await expense.populate(POPULATE_EXPENSE);

  res.status(201).json({ expense });
});

const listGroupExpenses = asyncHandler(async (req, res) => {
  const group = await Group.findById(req.params.id);
  if (!group) {
    throw new AppError(404, 'Group not found');
  }

  ensureGroupMember(group, req.user._id);

  const expenses = await Expense.find({ group: group._id })
    .sort({ createdAt: -1, _id: -1 })
    .populate(POPULATE_EXPENSE);

  res.status(200).json({ expenses });
});

const updateExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.findById(req.params.id);
  if (!expense) {
    throw new AppError(404, 'Expense not found');
  }

  if (String(expense.createdBy) !== String(req.user._id)) {
    throw new AppError(403, 'Only the expense creator can edit this expense');
  }

  const group = await Group.findById(expense.group);
  if (!group) {
    throw new AppError(404, 'Group not found');
  }
  ensureGroupMember(group, req.user._id);

  const memberIdSet = new Set(group.members.map((m) => String(m)));
  const { description, amount, paidBy, splitType, participants, splits } = req.body;

  if (!memberIdSet.has(String(paidBy))) {
    throw new AppError(400, 'Payer must be a member of the group');
  }

  const validatedSplits = buildValidatedSplits({
    amount,
    splitType,
    participants,
    splits,
    memberIdSet,
  });

  expense.description = description.trim();
  expense.amount = amount;
  expense.paidBy = paidBy;
  expense.splitType = splitType;
  expense.splits = validatedSplits;

  await expense.save();
  await expense.populate(POPULATE_EXPENSE);

  res.status(200).json({ expense });
});

const deleteExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.findById(req.params.id);
  if (!expense) {
    throw new AppError(404, 'Expense not found');
  }

  if (String(expense.createdBy) !== String(req.user._id)) {
    throw new AppError(403, 'Only the expense creator can delete this expense');
  }

  const group = await Group.findById(expense.group);
  if (!group) {
    throw new AppError(404, 'Group not found');
  }
  ensureGroupMember(group, req.user._id);

  await expense.deleteOne();

  res.status(204).send();
});

module.exports = {
  createExpense,
  listGroupExpenses,
  updateExpense,
  deleteExpense,
};
