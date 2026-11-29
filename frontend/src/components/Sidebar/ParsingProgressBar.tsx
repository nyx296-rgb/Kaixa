// ParsingProgressBar.tsx
// Granular progress bar shown during mailbox indexing with cancel button

import React from 'react';
import { X, FolderOpen, Spinner } from '@phosphor-icons/react';
import { useEmailStore } from '../../store/emailStore';
import { cancelJob } from '../../lib/api';

export default function ParsingProgressBar() {
  const jobProgress = useEmailStore((s) => s.jobProgress);
  const activeJobId = useEmailStore((s) => s.activeJobId);
  const setJobProgress = useEmailStore((s) => s.setJobProgress);

  if (!jobProgress || !activeJobId) return null;

  const { status, progress, indexed, total, current_folder } = jobProgress;

  // Only show while actively indexing
  if (!['pending', 'parsing', 'indexing'].includes(status)) return null;

  const pct = Math.round(progress);
  const indexedFmt = indexed?.toLocaleString('pt-BR') ?? '0';
  const totalFmt = total > 0 ? total.toLocaleString('pt-BR') : '…';

  const handleCancel = async () => {
    if (!activeJobId) return;
    try {
      await cancelJob(activeJobId);
      setJobProgress({ ...jobProgress, status: 'cancelled' });
    } catch {
      // ignore
    }
  };

  return (
    <div
      id="parsing-progress-bar"
      className="flex-shrink-0 px-3 py-2.5 border border-app-line rounded-xl bg-app-card mx-1 mb-2"
    >
      {/* Header row */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-app-accent">
          <Spinner size={12} className="animate-spin" />
          <span>Indexando…</span>
        </div>
        <button
          id="btn-cancel-indexing"
          onClick={handleCancel}
          title="Cancelar indexação"
          className="p-0.5 rounded hover:bg-app-coral/15 text-app-ink-500 hover:text-app-coral transition-colors"
        >
          <X size={12} />
        </button>
      </div>

      {/* Progress bar */}
      <div className="progress-bar mb-2">
        <div
          className="progress-bar-fill"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Stats row */}
      <div className="flex items-center justify-between text-[10px] text-app-ink-500">
        <span>{indexedFmt} / {totalFmt} emails</span>
        <span>{pct}%</span>
      </div>

      {/* Current folder */}
      {current_folder && (
        <div className="flex items-center gap-1 mt-1 text-[10px] text-app-ink-500 truncate">
          <FolderOpen size={10} className="flex-shrink-0 text-app-accent/60" />
          <span className="truncate">{current_folder}</span>
        </div>
      )}
    </div>
  );
}
