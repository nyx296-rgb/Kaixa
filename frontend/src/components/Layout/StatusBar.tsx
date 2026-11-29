// components/Layout/StatusBar.tsx
// Barra de status do arquivo: fonte ativa, pasta e contagens.

import React from 'react';
import { useEmailStore } from '../../store/emailStore';

function formatSize(bytes: number): string {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const digits = value >= 100 || unit === 0 ? 0 : 1;
  return `${value.toFixed(digits).replace('.', ',')} ${units[unit]}`;
}

export default function StatusBar() {
  const mailboxes = useEmailStore((s) => s.mailboxes);
  const activeMailbox = useEmailStore((s) => s.activeMailbox);
  const selectedFolderPath = useEmailStore((s) => s.selectedFolderPath);
  const emails = useEmailStore((s) => s.emails);
  const selectedEmailIds = useEmailStore((s) => s.selectedEmailIds);
  const isLoadingEmails = useEmailStore((s) => s.isLoadingEmails);

  const totalSize = mailboxes.reduce((sum, mb) => sum + (mb.file_size || 0), 0);
  const unread = emails.filter((e) => !e.is_read).length;
  const folderName = selectedFolderPath?.split('/').filter(Boolean).pop();

  return (
    <footer
      aria-label="Status do arquivo"
      className="h-7 px-3 flex items-center justify-between gap-4 border-t border-app-line bg-app-panel font-mono text-[11.5px] text-app-ink-500 shrink-0 select-none"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          <span
            className={`w-1.5 h-1.5 rounded-full ${isLoadingEmails ? 'bg-app-amber' : 'bg-app-emerald'}`}
            aria-hidden="true"
          />
          {isLoadingEmails ? 'Carregando' : 'Pronto'}
        </span>

        {activeMailbox && (
          <span className="truncate hidden sm:inline">
            {activeMailbox.name} · {activeMailbox.file_format}
          </span>
        )}

        {folderName && (
          <span className="truncate hidden md:inline text-app-ink-400">{folderName}</span>
        )}
      </div>

      <div className="flex items-center gap-3 whitespace-nowrap">
        {unread > 0 && (
          <span className="hidden sm:inline">
            <b className="font-medium text-app-ink-400">{unread}</b> não lidas na lista
          </span>
        )}
        {selectedEmailIds.size > 0 && (
          <span>
            <b className="font-medium text-app-ink-400">{selectedEmailIds.size}</b> selecionadas
          </span>
        )}
        <span className="hidden md:inline">
          <b className="font-medium text-app-ink-400">{emails.length}</b> na lista
        </span>
        <span className="hidden lg:inline">
          <b className="font-medium text-app-ink-400">{mailboxes.length}</b> fontes
        </span>
        {totalSize > 0 && (
          <span className="hidden xl:inline">{formatSize(totalSize)}</span>
        )}
        <span className="hidden xl:inline text-app-ink-500">J K navegar</span>
      </div>
    </footer>
  );
}
