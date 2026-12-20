import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Cloud, CloudOff, History, ScanLine, Trash2 } from 'lucide-react';
import { GradeBadge } from '../components/GradeBadge';
import { useAuth } from '../lib/auth';
import {
  deleteScanEntry,
  loadHistory,
  setActiveScan,
  syncLocalHistoryToCloud,
  type SavedScanEntry,
} from '../lib/historyStore';

export function HistoryPage() {
  const { user, openAuthModal } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<SavedScanEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const refresh = async () => {
    setLoading(true);
    const data = await loadHistory(user?.id ?? null);
    setItems(data);
    setLoading(false);
  };

  useEffect(() => {
    void refresh();
  }, [user?.id]);

  const handleOpen = (entry: SavedScanEntry) => {
    setActiveScan(entry);
    navigate(`/results/${entry.id}`);
  };

  const handleDelete = async (id: string) => {
    await deleteScanEntry(id, user?.id ?? null);
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleSync = async () => {
    if (!user) {
      openAuthModal();
      return;
    }
    setSyncing(true);
    await syncLocalHistoryToCloud(user.id);
    await refresh();
    setSyncing(false);
  };

  const hasUnsynced = items.some((i) => !i.syncedToCloud);

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--brand-soft)',
              borderColor: 'var(--brand-soft-border)',
              color: 'var(--brand-text)',
            }}
          >
            <History className="h-3.5 w-3.5" />
            Recent Analyses
          </span>
          <h1 className="mt-3 font-display text-3xl font-extrabold text-[var(--text-primary)]">Scan History</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {user
              ? 'Synced securely to your Nutrigrade account.'
              : 'Saved privately in this browser. Sign in optionally to sync across devices.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {!user && items.length > 0 && (
            <button type="button" onClick={openAuthModal} className="btn-secondary rounded-full px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5">
              <Cloud className="h-3.5 w-3.5 text-[var(--brand)]" />
              Sign in to sync
            </button>
          )}
          {user && hasUnsynced && (
            <button type="button" disabled={syncing} onClick={() => void handleSync()} className="btn-secondary rounded-full px-4 py-2 text-xs font-semibold">
              {syncing ? 'Syncing…' : 'Sync local scans'}
            </button>
          )}
          <Link to="/scan" className="btn-brand inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold">
            <ScanLine className="h-3.5 w-3.5" />
            New Scan
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="mt-10 text-center text-sm text-[var(--text-muted)]">Loading scan history…</div>
      ) : items.length === 0 ? (
        <div className="surface-card mt-10 rounded-3xl p-10 text-center">
          <History className="mx-auto h-10 w-10 text-[var(--text-muted)] opacity-50" />
          <h2 className="mt-4 font-display text-lg font-bold text-[var(--text-primary)]">No scans yet</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Analyze a food label or barcode and your reports will appear here automatically.
          </p>
          <Link to="/scan" className="btn-brand mt-6 inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold">
            <ScanLine className="h-4 w-4" />
            Scan Your First Product
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="surface-card flex flex-col gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between transition-colors hover:border-[var(--border-strong)]"
            >
              <button
                type="button"
                onClick={() => handleOpen(item)}
                className="flex flex-1 items-center gap-4 text-left min-w-0"
              >
                <GradeBadge grade={item.analysis.overallGrade} size="md" showRing={false} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-display text-sm font-bold text-[var(--text-primary)]">
                    {item.extracted.productName || 'Unidentified Product'}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)]">
                    {item.extracted.brand && <span>{item.extracted.brand}</span>}
                    <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                    <span>· {item.analysis.confidence.overallScore}% confident</span>
                    {item.syncedToCloud ? (
                      <span className="inline-flex items-center gap-0.5 text-[var(--brand-text)]">
                        <Cloud className="h-3 w-3" /> Synced
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5">
                        <CloudOff className="h-3 w-3" /> Local
                      </span>
                    )}
                  </div>
                </div>
              </button>

              <div className="flex items-center gap-2 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => handleOpen(item)}
                  className="btn-secondary rounded-full px-3.5 py-1.5 text-xs font-semibold"
                >
                  View Report
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(item.id)}
                  aria-label="Delete scan record"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
