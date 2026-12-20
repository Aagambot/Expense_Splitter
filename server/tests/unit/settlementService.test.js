const {
  computeEqualSplits,
  buildValidatedSplits,
  calculateNetBalances,
  simplifyDebts,
  validateSettlementAmount,
} = require('../../src/services/settlementService');

describe('settlementService unit tests', () => {
  describe('computeEqualSplits', () => {
    it('splits 1000 paise among 3 participants as 334, 333, 333 in order', () => {
      const splits = computeEqualSplits(1000, ['u1', 'u2', 'u3']);
      expect(splits).toEqual([
        { user: 'u1', amount: 334 },
        { user: 'u2', amount: 333 },
        { user: 'u3', amount: 333 },
      ]);
      const sum = splits.reduce((acc, s) => acc + s.amount, 0);
      expect(sum).toBe(1000);
    });

    it('splits evenly when divisible', () => {
      const splits = computeEqualSplits(900, ['a', 'b', 'c']);
      expect(splits).toEqual([
        { user: 'a', amount: 300 },
        { user: 'b', amount: 300 },
        { user: 'c', amount: 300 },
      ]);
    });

    it('rejects duplicate participants or amount smaller than participant count', () => {
      expect(() => computeEqualSplits(100, ['u1', 'u1'])).toThrow();
      expect(() => computeEqualSplits(2, ['u1', 'u2', 'u3'])).toThrow();
    });
  });

  describe('buildValidatedSplits', () => {
    const memberIdSet = new Set(['a', 'b', 'c']);

    it('validates exact splits summing to total', () => {
      const splits = buildValidatedSplits({
        amount: 500,
        splitType: 'exact',
        splits: [
          { user: 'a', amount: 200 },
          { user: 'b', amount: 300 },
        ],
        memberIdSet,
      });
      expect(splits).toEqual([
        { user: 'a', amount: 200 },
        { user: 'b', amount: 300 },
      ]);
    });

    it('rejects exact splits that do not sum to total or include non-members', () => {
      expect(() =>
        buildValidatedSplits({
          amount: 500,
          splitType: 'exact',
          splits: [
            { user: 'a', amount: 200 },
            { user: 'b', amount: 250 },
          ],
          memberIdSet,
        })
      ).toThrow(/sum to the total/i);

      expect(() =>
        buildValidatedSplits({
          amount: 500,
          splitType: 'exact',
          splits: [
            { user: 'a', amount: 200 },
            { user: 'outsider', amount: 300 },
          ],
          memberIdSet,
        })
      ).toThrow(/members of the group/i);
    });
  });

  describe('calculateNetBalances & simplifyDebts', () => {
    it('matches PRD Section 6 worked example and sums to zero', () => {
      const memberIds = ['A', 'B', 'C'];
      const expenses = [
        {
          paidBy: 'A',
          amount: 900,
          splits: [
            { user: 'A', amount: 300 },
            { user: 'B', amount: 300 },
            { user: 'C', amount: 300 },
          ],
        },
        {
          paidBy: 'B',
          amount: 300,
          splits: [
            { user: 'A', amount: 100 },
            { user: 'B', amount: 100 },
            { user: 'C', amount: 100 },
          ],
        },
      ];

      const netByUser = calculateNetBalances(memberIds, expenses, []);
      expect(netByUser).toEqual({ A: 500, B: -100, C: -400 });

      const totalNet = Object.values(netByUser).reduce((acc, v) => acc + v, 0);
      expect(totalNet).toBe(0);

      const transfers = simplifyDebts(netByUser);
      expect(transfers).toEqual([
        { from: 'C', to: 'A', amount: 400 },
        { from: 'B', to: 'A', amount: 100 },
      ]);
      expect(transfers.length).toBeLessThanOrEqual(memberIds.length - 1);
    });

    it('brings all balances to zero when suggested settlements are applied', () => {
      const memberIds = ['u1', 'u2', 'u3', 'u4'];
      const expenses = [
        {
          paidBy: 'u1',
          amount: 1000,
          splits: computeEqualSplits(1000, ['u1', 'u2', 'u3']),
        },
        {
          paidBy: 'u2',
          amount: 600,
          splits: [
            { user: 'u3', amount: 250 },
            { user: 'u4', amount: 350 },
          ],
        },
      ];

      const initialNets = calculateNetBalances(memberIds, expenses, []);
      expect(Object.values(initialNets).reduce((a, b) => a + b, 0)).toBe(0);

      const transfers = simplifyDebts(initialNets);
      const settledNets = calculateNetBalances(memberIds, expenses, transfers);
      expect(settledNets).toEqual({ u1: 0, u2: 0, u3: 0, u4: 0 });
      expect(simplifyDebts(settledNets)).toEqual([]);
    });
  });

  describe('validateSettlementAmount (FR-20)', () => {
    const netByUser = { A: 500, B: -300, C: -200 };

    it('allows settlement up to min(-net[from], net[to])', () => {
      expect(() =>
        validateSettlementAmount({ fromId: 'B', toId: 'A', amount: 300, netByUser })
      ).not.toThrow();
    });

    it('rejects overpayment above debt or credit', () => {
      expect(() =>
        validateSettlementAmount({ fromId: 'B', toId: 'A', amount: 301, netByUser })
      ).toThrow(/exceeds/i);
      expect(() =>
        validateSettlementAmount({ fromId: 'A', toId: 'B', amount: 100, netByUser })
      ).toThrow(/no outstanding balance/i);
    });
  });
});
