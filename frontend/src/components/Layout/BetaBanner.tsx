import React, { useState } from 'react';
import { Warning, X, Bug } from '@phosphor-icons/react';

interface Props {
  onReportBug?: () => void;
}

export default function BetaBanner({ onReportBug }: Props) {
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('beta_banner_dismissed') === 'true';
    }
    return true;
  });

  const handleDismiss = () => {
    localStorage.setItem('beta_banner_dismissed', 'true');
    setDismissed(true);
  };

  if (dismissed) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[9999] bg-app-amber flex items-center justify-center gap-3 px-4 py-1.5 text-xs font-medium text-app-bg shadow-md">
      <Warning size={14} weight="fill" className="flex-shrink-0" />
      <span>
        Versão Beta — Funcionalidades em teste. Encontrou um bug?{' '}
        <button
          onClick={onReportBug}
          className="font-bold underline underline-offset-2 hover:opacity-80 transition-opacity"
        >
          Reporte ao admin
        </button>
      </span>
      <button
        onClick={handleDismiss}
        className="flex items-center opacity-80 hover:opacity-100 transition-opacity ml-1"
        title="Fechar aviso"
      >
        <X size={14} />
      </button>
    </div>
  );
}
