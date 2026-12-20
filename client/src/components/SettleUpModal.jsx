import { useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import api, { extractApiError } from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatPaise, paiseToRupeeInput, rupeesToPaise } from '../utils/currency';
import { useModalAnimation } from '../utils/useModalAnimation';

export default function SettleUpModal({ groupId, payment, onClose, onSettled }) {
  const [amountInput, setAmountInput] = useState(paiseToRupeeInput(payment.amount));
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { showToast } = useToast();
  const { backdropRef, panelRef, requestClose } = useModalAnimation(onClose);

  async function handleSubmit(e) {
    e.preventDefault();
    const paise = rupeesToPaise(amountInput);
    if (!paise) {
      setError('Enter a valid positive amount (up to 2 decimal places)');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await api.post(`/groups/${groupId}/settlements`, {
        from: payment.from._id,
        to: payment.to._id,
        amount: paise,
      });
      showToast('Settlement recorded', 'success');
      onSettled();
    } catch (err) {
      const parsed = extractApiError(err);
      if (parsed.isServerError) {
        showToast(parsed.message, 'error');
      } else {
        setError(parsed.fieldErrors.amount || parsed.message);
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
      aria-labelledby="settle-modal-title"
    >
      <div
        ref={panelRef}
        data-lenis-prevent
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div className="flex items-center justify-between">
          <h2 id="settle-modal-title" className="text-lg font-semibold text-slate-900">
            Record settlement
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

        <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
          <span className="font-semibold text-slate-900">{payment.from.name}</span>
          <ArrowRight className="h-4 w-4 text-slate-400" />
          <span className="font-semibold text-slate-900">{payment.to.name}</span>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="settle-amount" className="block text-sm font-medium text-slate-700">
                Amount (₹)
              </label>
              <span className="text-xs text-slate-500">
                Suggested: {formatPaise(payment.amount)}
              </span>
            </div>
            <input
              id="settle-amount"
              type="text"
              inputMode="decimal"
              value={amountInput}
              onChange={(e) => {
                setAmountInput(e.target.value);
                if (error) setError('');
              }}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
              autoFocus
            />
            {error && <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p>}
          </div>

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
              {submitting ? 'Recording...' : 'Confirm Payment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
