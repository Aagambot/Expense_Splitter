const AppError = require('../utils/AppError');

/**
 * Compute equal splits in integer paise, distributing remainder (+1 paisa)
 * to the first (amount % n) participants in the provided order.
 */
function computeEqualSplits(amount, participantIds) {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new AppError(400, 'Amount must be a positive integer in paise');
  }
  if (!Array.isArray(participantIds) || participantIds.length === 0) {
    throw new AppError(400, 'At least one participant is required');
  }

  const normalizedIds = participantIds.map((id) => String(id));
  if (new Set(normalizedIds).size !== normalizedIds.length) {
    throw new AppError(400, 'Duplicate participants are not allowed');
  }

  const count = normalizedIds.length;
  if (amount < count) {
    throw new AppError(400, 'Amount must be at least 1 paisa per participant');
  }

  const base = Math.floor(amount / count);
  const remainder = amount % count;

  return normalizedIds.map((user, index) => ({
    user,
    amount: base + (index < remainder ? 1 : 0),
  }));
}

/**
 * Validate and build stored splits for an expense ('equal' or 'exact').
 * Ensures all participants are unique group members and shares sum to amount.
 */
function buildValidatedSplits({ amount, splitType, participants, splits, memberIdSet }) {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new AppError(400, 'Amount must be a positive integer in paise');
  }

  if (splitType === 'equal') {
    if (!Array.isArray(participants) || participants.length === 0) {
      throw new AppError(400, 'At least one participant is required');
    }
    const normalizedIds = participants.map((id) => String(id));
    for (const id of normalizedIds) {
      if (!memberIdSet.has(id)) {
        throw new AppError(400, 'All participants must be members of the group');
      }
    }
    return computeEqualSplits(amount, normalizedIds);
  }

  if (splitType === 'exact') {
    if (!Array.isArray(splits) || splits.length === 0) {
      throw new AppError(400, 'Exact splits array is required');
    }

    const seen = new Set();
    let total = 0;
    const normalizedSplits = splits.map((item) => {
      const userId = String(item?.user || '');
      const share = item?.amount;

      if (!userId || !memberIdSet.has(userId)) {
        throw new AppError(400, 'All split participants must be members of the group');
      }
      if (seen.has(userId)) {
        throw new AppError(400, 'Duplicate participants are not allowed in splits');
      }
      seen.add(userId);

      if (!Number.isInteger(share) || share <= 0) {
        throw new AppError(400, 'Each exact split amount must be a positive integer in paise');
      }

      total += share;
      return { user: userId, amount: share };
    });

    if (Array.isArray(participants) && participants.length > 0) {
      const participantSet = new Set(participants.map((id) => String(id)));
      if (participantSet.size !== seen.size || [...participantSet].some((id) => !seen.has(id))) {
        throw new AppError(400, 'Exact splits must match the selected participants');
      }
    }

    if (total !== amount) {
      throw new AppError(400, 'Exact split amounts must sum to the total expense amount');
    }

    return normalizedSplits;
  }

  throw new AppError(400, 'Invalid split type; must be equal or exact');
}

/**
 * Calculate each member's net balance in integer paise:
 * net = total paid - total owed + settlements paid - settlements received.
 */
function calculateNetBalances(memberIds, expenses = [], settlements = []) {
  const netByUser = {};
  for (const id of memberIds) {
    netByUser[String(id)] = 0;
  }

  for (const expense of expenses) {
    const payerId = String(expense.paidBy?._id || expense.paidBy);
    netByUser[payerId] = (netByUser[payerId] || 0) + expense.amount;

    for (const split of expense.splits) {
      const participantId = String(split.user?._id || split.user);
      netByUser[participantId] = (netByUser[participantId] || 0) - split.amount;
    }
  }

  for (const settlement of settlements) {
    const fromId = String(settlement.from?._id || settlement.from);
    const toId = String(settlement.to?._id || settlement.to);
    netByUser[fromId] = (netByUser[fromId] || 0) + settlement.amount;
    netByUser[toId] = (netByUser[toId] || 0) - settlement.amount;
  }

  return netByUser;
}

/**
 * Greedy debt simplification algorithm matching the largest debtor with the largest creditor.
 * Produces at most n - 1 transfers in O(n^2 log n) for small groups (or O(n log n) with heaps).
 */
function simplifyDebts(netByUser) {
  const creditors = [];
  const debtors = [];

  for (const [userId, net] of Object.entries(netByUser)) {
    if (net > 0) {
      creditors.push({ userId, amount: net });
    } else if (net < 0) {
      debtors.push({ userId, amount: -net });
    }
  }

  const byAmountDescThenId = (a, b) => b.amount - a.amount || a.userId.localeCompare(b.userId);
  const transfers = [];

  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort(byAmountDescThenId);
    debtors.sort(byAmountDescThenId);

    const largestCreditor = creditors[0];
    const largestDebtor = debtors[0];
    const transferAmount = Math.min(largestCreditor.amount, largestDebtor.amount);

    transfers.push({
      from: largestDebtor.userId,
      to: largestCreditor.userId,
      amount: transferAmount,
    });

    largestCreditor.amount -= transferAmount;
    largestDebtor.amount -= transferAmount;

    if (largestCreditor.amount === 0) {
      creditors.shift();
    }
    if (largestDebtor.amount === 0) {
      debtors.shift();
    }
  }

  return transfers;
}

/**
 * Validate FR-20 overpayment check:
 * 'from' must be a net debtor, 'to' must be a net creditor, and amount <= min(-net[from], net[to]).
 */
function validateSettlementAmount({ fromId, toId, amount, netByUser }) {
  const fromNet = netByUser[String(fromId)] ?? 0;
  const toNet = netByUser[String(toId)] ?? 0;

  if (fromNet >= 0) {
    throw new AppError(400, 'Payer has no outstanding balance to settle');
  }
  if (toNet <= 0) {
    throw new AppError(400, 'Recipient is not owed money in this group');
  }

  const maxAllowed = Math.min(-fromNet, toNet);
  if (amount > maxAllowed) {
    throw new AppError(400, 'Settlement amount exceeds what is owed');
  }
}

module.exports = {
  computeEqualSplits,
  buildValidatedSplits,
  calculateNetBalances,
  simplifyDebts,
  validateSettlementAmount,
};
