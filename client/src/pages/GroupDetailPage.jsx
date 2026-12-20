import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  Scale,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import BalanceAmount from '../components/BalanceAmount';
import ExpenseModal from '../components/ExpenseModal';
import SettleUpModal from '../components/SettleUpModal';
import api, { extractApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatPaise } from '../utils/currency';
import { gsap, MOTION_MEDIA_QUERY, ScrollTrigger, useGSAP } from '../utils/gsapSetup';

export default function GroupDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const mainRef = useRef(null);

  const [activeTab, setActiveTab] = useState('expenses');
  const [group, setGroup] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [balancesData, setBalancesData] = useState({
    balances: [],
    simplifiedPayments: [],
    settlements: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [settlingPayment, setSettlingPayment] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const [memberEmail, setMemberEmail] = useState('');
  const [memberError, setMemberError] = useState('');
  const [addingMember, setAddingMember] = useState(false);

  const fetchGroupData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [groupRes, expRes, balRes] = await Promise.all([
        api.get(`/groups/${id}`),
        api.get(`/groups/${id}/expenses`),
        api.get(`/groups/${id}/balances`),
      ]);
      setGroup(groupRes.data.group);
      setExpenses(expRes.data.expenses || []);
      setBalancesData(balRes.data);
    } catch (err) {
      const parsed = extractApiError(err);
      setError(parsed.message);
      if (parsed.isServerError) {
        showToast(parsed.message, 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    fetchGroupData();
  }, [fetchGroupData]);

  useGSAP(
    () => {
      if (loading || !group) return;

      const mm = gsap.matchMedia();
      mm.add(MOTION_MEDIA_QUERY, () => {
        const items = gsap.utils.toArray('.expense-item, .payment-item');
        items.forEach((item) => {
          gsap.from(item, {
            y: 16,
            opacity: 0,
            duration: 0.35,
            ease: 'power2.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: item,
              start: 'top 94%',
              once: true,
            },
          });
        });
      });

      ScrollTrigger.refresh();
      return () => mm.revert();
    },
    {
      scope: mainRef,
      dependencies: [
        loading,
        group,
        activeTab,
        expenses.length,
        balancesData.simplifiedPayments.length,
        balancesData.settlements.length,
      ],
    }
  );

  async function handleDeleteExpense(expenseId) {
    setDeletingId(expenseId);
    try {
      await api.delete(`/expenses/${expenseId}`);
      showToast('Expense deleted', 'success');
      setConfirmDeleteId(null);
      await fetchGroupData();
    } catch (err) {
      const parsed = extractApiError(err);
      showToast(parsed.message, 'error');
    } finally {
      setDeletingId(null);
    }
  }

  async function handleAddMember(e) {
    e.preventDefault();
    const trimmed = memberEmail.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setMemberError('Enter a valid registered email address');
      return;
    }

    setMemberError('');
    setAddingMember(true);
    try {
      await api.post(`/groups/${id}/members`, { email: trimmed });
      showToast('Member added to group', 'success');
      setMemberEmail('');
      await fetchGroupData();
    } catch (err) {
      const parsed = extractApiError(err);
      if (parsed.isServerError) {
        showToast(parsed.message, 'error');
      } else {
        setMemberError(parsed.fieldErrors.email || parsed.message);
      }
    } finally {
      setAddingMember(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
          <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-200" />
          <div className="mt-6 h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        </main>
      </div>
    );
  }

  if (error || !group) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to dashboard
          </Link>
          <div className="mt-6 rounded-2xl border border-rose-200 bg-white p-8 text-center">
            <p className="text-sm font-medium text-rose-700">{error || 'Group not found'}</p>
            <button
              type="button"
              onClick={fetchGroupData}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-4 w-4" />
              Retry
            </button>
          </div>
        </main>
      </div>
    );
  }

  const tabs = [
    { id: 'expenses', label: 'Expenses', count: expenses.length, icon: Receipt },
    {
      id: 'balances',
      label: 'Balances',
      count: balancesData.simplifiedPayments.length,
      icon: Scale,
    },
    { id: 'members', label: 'Members', count: group.members.length, icon: Users },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main ref={mainRef} className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to dashboard
        </Link>

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{group.name}</h1>
            <p className="mt-1 text-sm text-slate-500">
              {group.members.length} {group.members.length === 1 ? 'member' : 'members'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingExpense(null);
              setShowExpenseModal(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            <span>Add Expense</span>
          </button>
        </div>

        {/* Tabs */}
        <div className="mt-6 flex gap-2 border-b border-slate-200">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'border-emerald-600 text-emerald-700'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Tab content */}
        {activeTab === 'expenses' && (
          <section className="mt-6 space-y-3">
            {expenses.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <Receipt className="mx-auto h-9 w-9 text-slate-400" />
                <h3 className="mt-3 text-base font-semibold text-slate-900">No expenses yet</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Record the first shared expense in {group.name}.
                </p>
              </div>
            ) : (
              expenses.map((expense) => {
                const isCreator =
                  String(expense.createdBy?._id || expense.createdBy) === String(user?._id);
                return (
                  <div
                    key={expense._id}
                    className="expense-item rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-semibold text-slate-900">
                            {expense.description}
                          </h3>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium capitalize text-slate-600">
                            {expense.splitType}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          Paid by{' '}
                          <span className="font-medium text-slate-700">
                            {expense.paidBy?.name || 'Member'}
                          </span>{' '}
                          • {new Date(expense.createdAt).toLocaleDateString()}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-lg font-bold text-slate-900">
                          {formatPaise(expense.amount)}
                        </span>
                        {isCreator && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingExpense(expense);
                                setShowExpenseModal(true);
                              }}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                              aria-label={`Edit ${expense.description}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            {confirmDeleteId === expense._id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={deletingId === expense._id}
                                  onClick={() => handleDeleteExpense(expense._id)}
                                  className="rounded-lg bg-rose-600 px-2 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                                >
                                  {deletingId === expense._id ? '...' : 'Confirm'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(expense._id)}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                                aria-label={`Delete ${expense.description}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                      {expense.splits.map((s) => (
                        <span
                          key={String(s.user?._id || s.user)}
                          className="rounded-lg bg-slate-50 px-2.5 py-1 text-xs text-slate-700 ring-1 ring-slate-200/80"
                        >
                          {s.user?.name || 'Member'}: {formatPaise(s.amount)}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </section>
        )}

        {activeTab === 'balances' && (
          <section className="mt-6 space-y-6">
            {/* Per-member net balances */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">Member net balances</h2>
              <div className="mt-4 divide-y divide-slate-100">
                {balancesData.balances.map((b) => (
                  <div key={b.user._id} className="flex items-center justify-between py-3">
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        {b.user.name}{' '}
                        {String(b.user._id) === String(user?._id) && (
                          <span className="text-xs text-slate-500">(You)</span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500">{b.user.email}</p>
                    </div>
                    <span
                      className={`text-sm font-semibold ${
                        b.netBalance > 0
                          ? 'text-emerald-600'
                          : b.netBalance < 0
                            ? 'text-rose-600'
                            : 'text-slate-500'
                      }`}
                    >
                      {b.netBalance === 0 ? (
                        'Settled up'
                      ) : (
                        <BalanceAmount paise={b.netBalance} showPlus />
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Simplified settlement plan */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">
                Suggested settlement plan (who pays whom)
              </h2>

              {balancesData.simplifiedPayments.length === 0 ? (
                <div className="mt-4 flex items-center gap-2.5 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span>Everyone is settled up! All balances are zero.</span>
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {balancesData.simplifiedPayments.map((payment) => {
                    const isParty =
                      String(payment.from._id) === String(user?._id) ||
                      String(payment.to._id) === String(user?._id);
                    return (
                      <div
                        key={`${payment.from._id}-${payment.to._id}`}
                        className="payment-item flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-semibold text-slate-900">{payment.from.name}</span>
                          <ArrowRight className="h-4 w-4 text-slate-400" />
                          <span className="font-semibold text-slate-900">{payment.to.name}</span>
                          <span className="ml-1 rounded-lg bg-white px-2.5 py-0.5 font-bold text-slate-900 ring-1 ring-slate-200">
                            {formatPaise(payment.amount)}
                          </span>
                        </div>

                        {isParty ? (
                          <button
                            type="button"
                            onClick={() => setSettlingPayment(payment)}
                            className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                          >
                            Settle Up
                          </button>
                        ) : (
                          <span className="text-xs text-slate-500">
                            Only payer or recipient can record
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Recorded settlements history */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">Recorded settlements</h2>
              {balancesData.settlements.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">No settlements recorded yet.</p>
              ) : (
                <div className="mt-3 divide-y divide-slate-100">
                  {balancesData.settlements.map((s) => (
                    <div
                      key={s._id}
                      className="payment-item flex items-center justify-between py-3 text-sm"
                    >
                      <div>
                        <span className="font-medium text-slate-900">{s.from?.name}</span> paid{' '}
                        <span className="font-medium text-slate-900">{s.to?.name}</span>
                        <p className="text-xs text-slate-500">
                          {new Date(s.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <span className="font-semibold text-emerald-700">
                        {formatPaise(s.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === 'members' && (
          <section className="mt-6 space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">Add a member by email</h2>
              <p className="mt-1 text-xs text-slate-500">
                The person must already have a registered Expense Splitter account.
              </p>

              <form onSubmit={handleAddMember} className="mt-4 flex flex-col gap-3 sm:flex-row">
                <div className="flex-1">
                  <input
                    type="email"
                    value={memberEmail}
                    onChange={(e) => {
                      setMemberEmail(e.target.value);
                      if (memberError) setMemberError('');
                    }}
                    placeholder="friend@example.com"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                  />
                  {memberError && (
                    <p className="mt-1 text-xs font-medium text-rose-600">{memberError}</p>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={addingMember}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>{addingMember ? 'Adding...' : 'Add Member'}</span>
                </button>
              </form>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">Group members</h2>
              <div className="mt-3 divide-y divide-slate-100">
                {group.members.map((member) => (
                  <div key={member._id} className="flex items-center justify-between py-3">
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        {member.name}{' '}
                        {String(member._id) === String(user?._id) && (
                          <span className="text-xs text-slate-500">(You)</span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500">{member.email}</p>
                    </div>
                    {String(group.createdBy?._id || group.createdBy) === String(member._id) && (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                        Creator
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      {showExpenseModal && (
        <ExpenseModal
          group={group}
          currentUserId={user?._id}
          expense={editingExpense}
          onClose={() => {
            setShowExpenseModal(false);
            setEditingExpense(null);
          }}
          onSaved={() => {
            setShowExpenseModal(false);
            setEditingExpense(null);
            fetchGroupData();
          }}
        />
      )}

      {settlingPayment && (
        <SettleUpModal
          groupId={group._id}
          payment={settlingPayment}
          onClose={() => setSettlingPayment(null)}
          onSettled={() => {
            setSettlingPayment(null);
            fetchGroupData();
          }}
        />
      )}
    </div>
  );
}
