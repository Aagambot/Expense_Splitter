import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, FolderPlus, RefreshCw, Users } from 'lucide-react';
import Navbar from '../components/Navbar';
import BalanceAmount from '../components/BalanceAmount';
import CreateGroupModal from '../components/CreateGroupModal';
import api, { extractApiError } from '../services/api';
import { useToast } from '../context/ToastContext';
import { gsap, MOTION_MEDIA_QUERY, ScrollTrigger, useGSAP } from '../utils/gsapSetup';

export default function DashboardPage() {
  const [groups, setGroups] = useState([]);
  const [summary, setSummary] = useState({ totalOwed: 0, totalOwedToYou: 0, netBalance: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const { showToast } = useToast();
  const mainRef = useRef(null);

  const fetchGroups = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/groups');
      setGroups(res.data.groups || []);
      setSummary(res.data.summary || { totalOwed: 0, totalOwedToYou: 0, netBalance: 0 });
    } catch (err) {
      const parsed = extractApiError(err);
      setError(parsed.message);
      if (parsed.isServerError) {
        showToast(parsed.message, 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  useGSAP(
    () => {
      if (loading) return;
      ScrollTrigger.refresh();
      if (groups.length === 0) return;

      const mm = gsap.matchMedia();
      mm.add(MOTION_MEDIA_QUERY, () => {
        gsap.from('.group-card', {
          y: 16,
          opacity: 0,
          duration: 0.38,
          stagger: 0.06,
          ease: 'power2.out',
          clearProps: 'transform',
        });
      });

      return () => mm.revert();
    },
    { scope: mainRef, dependencies: [loading, groups.length] }
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main ref={mainRef} className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard</h1>
            <p className="mt-1 text-sm text-slate-600">
              Track your shared balances and open any group to split or settle up.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <FolderPlus className="h-4 w-4" />
            <span>New Group</span>
          </button>
        </div>

        {/* Summary cards */}
        <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">You owe</p>
            <p className="mt-2 text-2xl font-bold text-rose-600">
              <BalanceAmount paise={summary.totalOwed} />
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              You are owed
            </p>
            <p className="mt-2 text-2xl font-bold text-emerald-600">
              <BalanceAmount paise={summary.totalOwedToYou} />
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Net balance
            </p>
            <p
              className={`mt-2 text-2xl font-bold ${
                summary.netBalance > 0
                  ? 'text-emerald-600'
                  : summary.netBalance < 0
                    ? 'text-rose-600'
                    : 'text-slate-800'
              }`}
            >
              <BalanceAmount paise={summary.netBalance} showPlus />
            </p>
          </div>
        </section>

        {/* Groups list */}
        <section className="mt-8">
          <h2 className="text-base font-semibold text-slate-900">Your groups</h2>

          {loading ? (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
                />
              ))}
            </div>
          ) : error ? (
            <div className="mt-4 flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white p-8 text-center">
              <p className="text-sm font-medium text-rose-700">{error}</p>
              <button
                type="button"
                onClick={fetchGroups}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="h-4 w-4" />
                Retry
              </button>
            </div>
          ) : groups.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Users className="mx-auto h-9 w-9 text-slate-400" />
              <h3 className="mt-3 text-base font-semibold text-slate-900">No groups yet</h3>
              <p className="mt-1 text-sm text-slate-500">
                Create a group for your trip, apartment, or dinner to start splitting expenses.
              </p>
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <FolderPlus className="h-4 w-4" />
                Create your first group
              </button>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {groups.map((group) => {
                const net = group.myNetBalance || 0;
                return (
                  <Link
                    key={group._id}
                    to={`/groups/${group._id}`}
                    className="group-card group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-300 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold text-slate-900 group-hover:text-emerald-700">
                          {group.name}
                        </h3>
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                          <Users className="h-3.5 w-3.5" />
                          <span>
                            {group.members.length}{' '}
                            {group.members.length === 1 ? 'member' : 'members'}
                          </span>
                        </p>
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-slate-400 transition group-hover:text-emerald-600" />
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                      <span className="text-xs font-medium text-slate-500">Your status</span>
                      {net > 0 ? (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                          Owed <BalanceAmount paise={net} />
                        </span>
                      ) : net < 0 ? (
                        <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                          You owe <BalanceAmount paise={-net} />
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                          Settled up
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {showCreateModal && (
        <CreateGroupModal
          onClose={() => setShowCreateModal(false)}
          onCreated={() => {
            setShowCreateModal(false);
            fetchGroups();
          }}
        />
      )}
    </div>
  );
}
