const Group = require('../models/Group');
const Expense = require('../models/Expense');
const Settlement = require('../models/Settlement');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const {
  calculateNetBalances,
  simplifyDebts,
  validateSettlementAmount,
} = require('../services/settlementService');
const { ensureGroupMember } = require('./groupController');

const getGroupBalances = asyncHandler(async (req, res) => {
  const group = await Group.findById(req.params.id).populate('members', 'name email');
  if (!group) {
    throw new AppError(404, 'Group not found');
  }

  ensureGroupMember(group, req.user._id);

  const [expenses, settlements] = await Promise.all([
    Expense.find({ group: group._id }).lean(),
    Settlement.find({ group: group._id })
      .sort({ createdAt: -1, _id: -1 })
      .populate('from', 'name email')
      .populate('to', 'name email')
      .lean(),
  ]);

  const memberById = new Map();
  const memberIds = [];
  for (const member of group.members) {
    const idStr = String(member._id);
    memberIds.push(idStr);
    memberById.set(idStr, {
      _id: member._id,
      name: member.name,
      email: member.email,
    });
  }

  const netByUser = calculateNetBalances(memberIds, expenses, settlements);
  const rawTransfers = simplifyDebts(netByUser);

  const balances = memberIds.map((idStr) => ({
    user: memberById.get(idStr),
    netBalance: netByUser[idStr] || 0,
  }));

  const simplifiedPayments = rawTransfers.map((transfer) => ({
    from: memberById.get(transfer.from) || { _id: transfer.from },
    to: memberById.get(transfer.to) || { _id: transfer.to },
    amount: transfer.amount,
  }));

  res.status(200).json({
    balances,
    simplifiedPayments,
    settlements,
  });
});

const createSettlement = asyncHandler(async (req, res) => {
  const group = await Group.findById(req.params.id);
  if (!group) {
    throw new AppError(404, 'Group not found');
  }

  ensureGroupMember(group, req.user._id);

  const { from, to, amount } = req.body;
  if (String(from) === String(to)) {
    throw new AppError(400, 'Payer and recipient cannot be the same user');
  }

  const memberIdSet = new Set(group.members.map((m) => String(m)));
  if (!memberIdSet.has(String(from)) || !memberIdSet.has(String(to))) {
    throw new AppError(400, 'Both settlement parties must be members of the group');
  }

  const requesterId = String(req.user._id);
  if (requesterId !== String(from) && requesterId !== String(to)) {
    throw new AppError(403, 'Only the payer or recipient can record this settlement');
  }

  const [expenses, settlements] = await Promise.all([
    Expense.find({ group: group._id }).lean(),
    Settlement.find({ group: group._id }).lean(),
  ]);

  const netByUser = calculateNetBalances([...memberIdSet], expenses, settlements);
  validateSettlementAmount({ fromId: from, toId: to, amount, netByUser });

  const settlement = await Settlement.create({
    group: group._id,
    from,
    to,
    amount,
  });

  await settlement.populate([
    { path: 'from', select: 'name email' },
    { path: 'to', select: 'name email' },
  ]);

  res.status(201).json({ settlement });
});

module.exports = {
  getGroupBalances,
  createSettlement,
};
