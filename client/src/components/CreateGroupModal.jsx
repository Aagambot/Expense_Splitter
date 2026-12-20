import { useState } from 'react';
import { X } from 'lucide-react';
import api, { extractApiError } from '../services/api';
import { useToast } from '../context/ToastContext';
import { useModalAnimation } from '../utils/useModalAnimation';

export default function CreateGroupModal({ onClose, onCreated }) {
  const [name, setName] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { showToast } = useToast();
  const { backdropRef, panelRef, requestClose } = useModalAnimation(onClose);

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setFieldError('Group name is required');
      return;
    }

    setFieldError('');
    setSubmitting(true);
    try {
      const res = await api.post('/groups', { name: trimmed });
      showToast('Group created', 'success');
      onCreated(res.data.group);
    } catch (err) {
      const parsed = extractApiError(err);
      if (parsed.isServerError) {
        showToast(parsed.message, 'error');
      } else {
        setFieldError(parsed.fieldErrors.name || parsed.message);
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
      aria-labelledby="create-group-title"
    >
      <div
        ref={panelRef}
        data-lenis-prevent
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div className="flex items-center justify-between">
          <h2 id="create-group-title" className="text-lg font-semibold text-slate-900">
            Create a new group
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

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="group-name" className="block text-sm font-medium text-slate-700">
              Group name
            </label>
            <input
              id="group-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (fieldError) setFieldError('');
              }}
              placeholder="e.g. Goa Trip or Flat 4B"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
              autoFocus
            />
            {fieldError && <p className="mt-1.5 text-xs font-medium text-rose-600">{fieldError}</p>}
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
              {submitting ? 'Creating...' : 'Create Group'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
