const Group = require('../models/Group');
const User = require('../models/User');
const Expense = require('../models/Expense');
const Settlement = require('../models/Settlement');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { calculateNetBalances } = require('../services/settlementService');

function ensureGroupMember(group, userId) {
  const isMember = group.members.some((m) => String(m._id || m) === String(userId));
  if (!isMember) {
    throw new AppError(403, 'You are not a member of this group');
  }
}

const createGroup = asyncHandler(async (req, res) => {
  const name = req.body.name.trim();
  const group = await Group.create({
    name,
    createdBy: req.user._id,
    members: [req.user._id],
  });

  await group.populate([
    { path: 'createdBy', select: 'name email' },
    { path: 'members', select: 'name email' },
  ]);

  res.status(201).json({ group });
});

const listMyGroups = asyncHandler(async (req, res) => {
  const groups = await Group.find({ members: req.user._id })
    .sort({ createdAt: -1 })
    .populate('createdBy', 'name email')
    .populate('members', 'name email')
    .lean();

  const groupIds = groups.map((g) => g._id);
  const [expenses, settlements] = await Promise.all([
    Expense.find({ group: { $in: groupIds } }).lean(),
    Settlement.find({ group: { $in: groupIds } }).lean(),
  ]);

  const expensesByGroup = new Map();
  for (const expense of expenses) {
    const gid = String(expense.group);
    if (!expensesByGroup.has(gid)) expensesByGroup.set(gid, []);
    expensesByGroup.get(gid).push(expense);
  }

  const settlementsByGroup = new Map();
  for (const settlement of settlements) {
    const gid = String(settlement.group);
    if (!settlementsByGroup.has(gid)) settlementsByGroup.set(gid, []);
    settlementsByGroup.get(gid).push(settlement);
  }

  let totalOwed = 0;
  let totalOwedToYou = 0;
  const userIdStr = String(req.user._id);

  const enrichedGroups = groups.map((group) => {
    const gid = String(group._id);
    const memberIds = group.members.map((m) => String(m._id));
    const netByUser = calculateNetBalances(
      memberIds,
      expensesByGroup.get(gid) || [],
      settlementsByGroup.get(gid) || []
    );
    const myNetBalance = netByUser[userIdStr] || 0;
    if (myNetBalance < 0) {
      totalOwed += -myNetBalance;
    } else if (myNetBalance > 0) {
      totalOwedToYou += myNetBalance;
    }
    return {
      ...group,
      myNetBalance,
    };
  });

  res.status(200).json({
    groups: enrichedGroups,
    summary: {
      totalOwed,
      totalOwedToYou,
      netBalance: totalOwedToYou - totalOwed,
    },
  });
});

const getGroupById = asyncHandler(async (req, res) => {
  const group = await Group.findById(req.params.id)
    .populate('createdBy', 'name email')
    .populate('members', 'name email');

  if (!group) {
    throw new AppError(404, 'Group not found');
  }

  ensureGroupMember(group, req.user._id);

  res.status(200).json({ group });
});

const addMember = asyncHandler(async (req, res) => {
  const email = req.body.email.trim().toLowerCase();
  const group = await Group.findById(req.params.id);

  if (!group) {
    throw new AppError(404, 'Group not found');
  }

  ensureGroupMember(group, req.user._id);

  const userToAdd = await User.findOne({ email });
  if (!userToAdd) {
    throw new AppError(404, 'No registered user found with that email');
  }

  const alreadyMember = group.members.some((m) => String(m) === String(userToAdd._id));
  if (alreadyMember) {
    throw new AppError(409, 'User is already a member of this group');
  }

  group.members.push(userToAdd._id);
  await group.save();

  await group.populate([
    { path: 'createdBy', select: 'name email' },
    { path: 'members', select: 'name email' },
  ]);

  res.status(200).json({ group });
});

module.exports = {
  createGroup,
  listMyGroups,
  getGroupById,
  addMember,
  ensureGroupMember,
};
