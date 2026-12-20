import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import api, { extractApiError } from '../services/api';
import { useToast } from '../context/ToastContext';
import {
  computeEqualPreview,
  formatPaise,
  paiseToRupeeInput,
  rupeesToPaise,
} from '../utils/currency';
import { useModalAnimation } from '../utils/useModalAnimation';

export default function ExpenseModal({ group, currentUserId, expense = null, onClose, onSaved }) {
  const isEditing = Boolean(expense);
  const { showToast } = useToast();
  const { backdropRef, panelRef, requestClose } = useModalAnimation(onClose);

  const initialParticipants = useMemo(() => {
    if (expense) {
      return expense.splits.map((s) => String(s.user?._id || s.user));
    }
    return group.members.map((m) => String(m._id));
  }, [expense, group.members]);

  const initialExactInputs = useMemo(() => {
    const map = {};
    for (const member of group.members) {
      map[String(member._id)] = '';
    }
    if (expense && expense.splitType === 'exact') {
      for (const s of expense.splits) {
        map[String(s.user?._id || s.user)] = paiseToRupeeInput(s.amount);
      }
    }
    return map;
  }, [expense, group.members]);

  const [description, setDescription] = useState(expense?.description || '');
  const [amountInput, setAmountInput] = useState(expense ? paiseToRupeeInput(expense.amount) : '');
  const [paidBy, setPaidBy] = useState(
    String(expense?.paidBy?._id || expense?.paidBy || currentUserId || group.members[0]?._id || '')
  );
  const [splitType, setSplitType] = useState(expense?.splitType || 'equal');
  const [participants, setParticipants] = useState(initialParticipants);
  const [exactInputs, setExactInputs] = useState(initialExactInputs);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const memberMap = useMemo(() => {
    const m = new Map();
    for (const member of group.members) {
      m.set(String(member._id), member);
    }
    return m;
  }, [group.members]);

  const totalPaise = rupeesToPaise(amountInput);

  const equalPreview = useMemo(() => {
    if (splitType !== 'equal' || !totalPaise) return [];
    return computeEqualPreview(totalPaise, participants);
  }, [splitType, totalPaise, participants]);

  const exactSummary = useMemo(() => {
    let sum = 0;
    const items = [];
    for (const member of group.members) {
      const id = String(member._id);
      const raw = (exactInputs[id] || '').trim();
      if (!raw) continue;
      const paise = rupeesToPaise(raw);
      if (paise === null) {
        return { valid: false, sum: 0, items: [], invalidId: id };
      }
      sum += paise;
      items.push({ user: id, amount: paise });
    }
    return { valid: true, sum, items, invalidId: null };
  }, [exactInputs, group.members]);

  function toggleParticipant(memberId) {
    setParticipants((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const nextErrors = {};
    setFormError('');

    if (!description.trim()) {
      nextErrors.description = 'Description is required';
    }
    if (!totalPaise) {
      nextErrors.amount = 'Enter a valid positive amount (up to 2 decimal places)';
    }
    if (!paidBy) {
      nextErrors.paidBy = 'Select who paid';
    }

    let payload;
    if (splitType === 'equal') {
      if (participants.length === 0) {
        nextErrors.participants = 'Select at least one participant';
      } else if (totalPaise && totalPaise < participants.length) {
        nextErrors.amount = 'Amount must be at least ₹0.01 per participant';
      }
      payload = {
        description: description.trim(),
        amount: totalPaise,
        paidBy,
        splitType: 'equal',
        participants,
      };
    } else {
      if (!exactSummary.valid) {
        nextErrors.splits =
          'Enter valid positive amounts (up to 2 decimal places) for included members';
      } else if (exactSummary.items.length === 0) {
        nextErrors.splits = 'Enter at least one exact share';
      } else if (totalPaise && exactSummary.sum !== totalPaise) {
        nextErrors.splits = `Exact shares (${formatPaise(exactSummary.sum)}) must equal total (${formatPaise(totalPaise)})`;
      }
      payload = {
        description: description.trim(),
        amount: totalPaise,
        paidBy,
        splitType: 'exact',
        splits: exactSummary.items,
      };
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const res = isEditing
        ? await api.put(`/expenses/${expense._id}`, payload)
        : await api.post(`/groups/${group._id}/expenses`, payload);
      showToast(isEditing ? 'Expense updated' : 'Expense added', 'success');
      onSaved(res.data.expense);
    } catch (err) {
      const parsed = extractApiError(err);
      if (parsed.isServerError) {
        showToast(parsed.message, 'error');
      } else {
        setErrors(parsed.fieldErrors);
        setFormError(parsed.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      ref={backdropRef}
      data-lenis-prevent
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-modal-title"
    >
      <div
        ref={panelRef}
        data-lenis-prevent
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div className="flex items-center justify-between">
          <h2 id="expense-modal-title" className="text-lg font-semibold text-slate-900">
            {isEditing ? 'Edit expense' : 'Add expense'}
          </h2>
          <button
            type="button"
            onClick={requestClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {formError && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="exp-desc" className="block text-sm font-medium text-slate-700">
              Description
            </label>
            <input
              id="exp-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Dinner at Beach Shack"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
            />
            {errors.description && (
              <p className="mt-1 text-xs font-medium text-rose-600">{errors.description}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="exp-amount" className="block text-sm font-medium text-slate-700">
                Amount (₹)
              </label>
              <input
                id="exp-amount"
                type="text"
                inputMode="decimal"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="0.00"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
              />
              {errors.amount && (
                <p className="mt-1 text-xs font-medium text-rose-600">{errors.amount}</p>
              )}
            </div>

            <div>
              <label htmlFor="exp-payer" className="block text-sm font-medium text-slate-700">
                Paid by
              </label>
              <select
                id="exp-payer"
                value={paidBy}
                onChange={(e) => setPaidBy(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
              >
                {group.members.map((m) => (
                  <option key={m._id} value={m._id}>
                    {m.name} {String(m._id) === String(currentUserId) ? '(You)' : ''}
                  </option>
                ))}
              </select>
              {errors.paidBy && (
                <p className="mt-1 text-xs font-medium text-rose-600">{errors.paidBy}</p>
              )}
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-700">Split type</span>
            <div className="mt-1.5 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setSplitType('equal')}
                className={`rounded-lg py-1.5 text-sm font-medium transition ${
                  splitType === 'equal'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Equal
              </button>
              <button
                type="button"
                onClick={() => setSplitType('exact')}
                className={`rounded-lg py-1.5 text-sm font-medium transition ${
                  splitType === 'exact'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Exact amounts
              </button>
            </div>
          </div>

          {splitType === 'equal' ? (
            <div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">Split equally between</span>
                <button
                  type="button"
                  onClick={() => setParticipants(group.members.map((m) => String(m._id)))}
                  className="text-xs font-medium text-emerald-700 hover:underline"
                >
                  Select all
                </button>
              </div>
              <div className="mt-2 space-y-1.5">
                {group.members.map((m) => {
                  const id = String(m._id);
                  const checked = participants.includes(id);
                  const preview = equalPreview.find((p) => p.userId === id);
                  return (
                    <label
                      key={id}
                      className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3 py-2 hover:bg-slate-50"
                    >
                      <span className="flex items-center gap-2.5 text-sm text-slate-800">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleParticipant(id)}
                          className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                        />
                        {m.name}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        {checked && preview ? formatPaise(preview.amount) : '—'}
                      </span>
                    </label>
                  );
                })}
              </div>
              {errors.participants && (
                <p className="mt-1 text-xs font-medium text-rose-600">{errors.participants}</p>
              )}
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">
                  Exact share per member (₹)
                </span>
                {totalPaise && exactSummary.valid && (
                  <span
                    className={`text-xs font-semibold ${
                      exactSummary.sum === totalPaise ? 'text-emerald-700' : 'text-amber-600'
                    }`}
                  >
                    {exactSummary.sum === totalPaise
                      ? 'Matches total'
                      : `Remaining: ${formatPaise(totalPaise - exactSummary.sum)}`}
                  </span>
                )}
              </div>
              <div className="mt-2 space-y-2">
                {group.members.map((m) => {
                  const id = String(m._id);
                  return (
                    <div
                      key={id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2"
                    >
                      <span className="text-sm text-slate-800">{m.name}</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={exactInputs[id] || ''}
                        onChange={(e) =>
                          setExactInputs((prev) => ({ ...prev, [id]: e.target.value }))
                        }
                        placeholder="0.00"
                        className="w-28 rounded-lg border border-slate-300 px-2.5 py-1 text-right text-sm outline-none focus:border-emerald-600"
                      />
                    </div>
                  );
                })}
              </div>
              {errors.splits && (
                <p className="mt-1 text-xs font-medium text-rose-600">{errors.splits}</p>
              )}
            </div>
          )}

          {totalPaise &&
            ((splitType === 'equal' && equalPreview.length > 0) ||
              (splitType === 'exact' && exactSummary.valid && exactSummary.items.length > 0)) && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Live share preview
                </p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {(splitType === 'equal'
                    ? equalPreview.map((p) => ({ user: p.userId, amount: p.amount }))
                    : exactSummary.items
                  ).map((item) => (
                    <span
                      key={item.user}
                      className="rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-slate-700 shadow-sm ring-1 ring-slate-200"
                    >
                      {memberMap.get(item.user)?.name}: {formatPaise(item.amount)}
                    </span>
                  ))}
                </div>
              </div>
            )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={requestClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Add Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
