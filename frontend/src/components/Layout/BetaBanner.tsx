import React, { useState } from 'react';
import { Warning, X, Bug } from '@phosphor-icons/react';

interface Props {
  onReportBug?: () => void;
}

/**
 * BetaBanner — Versão Beta notice.
 * 
 * Thin sticky banner at the top of the page.
 * - Height: h-6 py-1.5 — fininho como tava
 * - Position: sticky top-0 — fixa no topo ao rolar, mas não cobre o hero no load
 * - Dismissible with X button
 * - Persistence via localStorage
 */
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

  // If already dismissed, don't render anything
  if (dismissed) return null;

  return (
    <div className="sticky top-0 z-50 bg-amber-500/95 backdrop-blur-sm border-b border-amber-200 h-6 py-1.5 flex items-center justify-center gap-3 px-4 text-xs font-medium text-amber-800 shadow-sm">
      <Warning size={13} className="flex-shrink-0 mr-2 opacity-90" />
      <span>
        Versão Beta — Funcionalidades em teste.{' '}
        <a
          href="javascript:void(0)"
          onClick={onReportBug}
          className="font-bold underline underline-offset-2 hover:opacity-80 transition-opacity text-amber-800"
        >
          Reporte ao admin
        </a>
      </span>
      <button
        onClick={handleDismiss}
        className="flex items-center opacity-80 hover:opacity-100 transition-opacity ml-2"
        title="Fechar aviso"
      >
        <X size={12} className="text-amber-600" />
      </button>
    </div>
  );
}