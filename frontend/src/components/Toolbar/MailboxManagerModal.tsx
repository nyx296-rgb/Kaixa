// components/Toolbar/MailboxManagerModal.tsx
// Modal for viewing and managing imported mailboxes

import React, { useState } from 'react';
import {
  X, HardDrive, Trash, FolderOpen, Spinner,
  Warning, Database,
} from '@phosphor-icons/react';
import { useEmailStore } from '../../store/emailStore';

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

const FORMAT_COLORS: Record<string, string> = {
  pst: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  ost: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  mbox: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  eml: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  msg: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
};

export default function MailboxManagerModal() {
  const showManagerModal = useEmailStore((s) => s.showManagerModal);
  const setShowManagerModal = useEmailStore((s) => s.setShowManagerModal);
  const mailboxes = useEmailStore((s) => s.mailboxes);
  const activeMailboxId = useEmailStore((s) => s.activeMailboxId);
  const setActiveMailbox = useEmailStore((s) => s.setActiveMailbox);
  const deleteMailbox = useEmailStore((s) => s.deleteMailbox);
  const loadMailboxes = useEmailStore((s) => s.loadMailboxes);

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  if (!showManagerModal) return null;

  const handleOpen = async (mailboxId: string) => {
    await setActiveMailbox(mailboxId);
    setShowManagerModal(false);
  };

  const handleDelete = async (mailboxId: string) => {
    if (confirmDeleteId !== mailboxId) {
      setConfirmDeleteId(mailboxId);
      return;
    }
    setDeletingId(mailboxId);
    try {
      await deleteMailbox(mailboxId);
      await loadMailboxes();
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-app-card border border-app-line rounded-2xl shadow-2xl w-full max-w-2xl mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-app-line">
          <div className="flex items-center gap-2">
            <Database size={16} className="text-app-accent" />
            <h2 className="text-sm font-bold text-app-ink-text">Gerenciar Mailboxes</h2>
          </div>
          <button
            onClick={() => setShowManagerModal(false)}
            className="p-1.5 rounded-lg hover:bg-app-hover transition-colors text-app-ink-500 hover:text-app-ink-text"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content */}
        <div className="px-5 py-4 max-h-[60vh] overflow-y-auto">
          {mailboxes.length === 0 ? (
            <div className="text-center py-10 animate-fadeIn">
              <HardDrive size={36} className="mx-auto mb-3 text-app-ink-500" />
              <p className="text-sm text-app-ink-400 font-medium">Nenhum mailbox importado</p>
              <p className="text-[11px] text-app-ink-500 mt-1">
                Clique em "Abrir Mailbox" na barra lateral para começar.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {mailboxes.map((mb) => {
                const isActive = activeMailboxId === mb.id;
                const isDeleting = deletingId === mb.id;
                const isConfirming = confirmDeleteId === mb.id;
                const fmtClass = FORMAT_COLORS[mb.file_format] || 'text-app-ink-500 bg-app-card border-app-line';

                return (
                  <div
                    key={mb.id}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-all ${
                      isActive
                        ? 'border-app-accent/30 bg-app-accent/5'
                        : 'border-app-line bg-app-hover/30 hover:bg-app-hover/50'
                    }`}
                  >
                    {/* Icon */}
                    <div className={`flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center ${fmtClass} border`}>
                      <HardDrive size={18} />
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-sm font-medium text-app-ink-text truncate">
                          {mb.name}
                        </span>
                        {isActive && (
                          <span className="flex-shrink-0 text-[9px] font-bold text-app-accent uppercase tracking-wider bg-app-accent/10 px-2 py-0.5 rounded-full">
                            Ativo
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-app-ink-500">
                        <span className={`uppercase font-semibold px-2 py-0.5 rounded border text-[10px] ${fmtClass}`}>
                          {mb.file_format}
                        </span>
                        {mb.encoding && (
                          <span className="text-[10px] text-app-ink-400">
                            {mb.encoding}
                          </span>
                        )}
                        <span>{formatFileSize(mb.file_size)}</span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {!isActive && (
                        <button
                          id={`btn-open-mb-${mb.id}`}
                          onClick={() => handleOpen(mb.id)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold text-app-accent bg-app-accent/10 hover:bg-app-accent/20 border border-app-accent/20 hover:border-app-accent/30 transition-all"
                          title="Abrir este mailbox"
                        >
                          <FolderOpen size={12} />
                          Abrir
                        </button>
                      )}

                      <button
                        id={`btn-delete-mb-${mb.id}`}
                        onClick={() => handleDelete(mb.id)}
                        disabled={isDeleting}
                        className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all border ${
                          isConfirming
                            ? 'text-app-coral bg-app-coral/20 border-app-coral/40 hover:bg-app-coral/30'
                            : 'text-app-ink-500 hover:text-app-coral bg-app-card hover:bg-app-coral/10 border-app-line hover:border-app-coral/20'
                        } disabled:opacity-50 disabled:cursor-not-allowed`}
                        title={isConfirming ? 'Clique novamente para confirmar' : 'Excluir mailbox'}
                      >
                        {isDeleting ? (
                          <Spinner size={12} className="animate-spin" />
                        ) : isConfirming ? (
                          <Warning size={12} />
                        ) : (
                          <Trash size={12} />
                        )}
                        {isConfirming ? 'Confirmar?' : 'Excluir'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-app-line">
          <span className="text-[11px] text-app-ink-500">
            {mailboxes.length} mailbox{mailboxes.length !== 1 ? 'es' : ''} importado{mailboxes.length !== 1 ? 's' : ''}
          </span>
          <button
            onClick={() => setShowManagerModal(false)}
            className="btn btn-ghost text-xs"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
