// components/ZoomBar.tsx
// Reusable zoom toolbar component

import React from 'react';
import { MagnifyingGlassPlus, MagnifyingGlassMinus, ArrowsOut } from '@phosphor-icons/react';

interface ZoomBarProps {
  zoom: number;
  zoomPercent: string;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  onFit?: () => void;
  className?: string;
  compact?: boolean;
}

const ZoomBar: React.FC<ZoomBarProps> = ({
  zoom,
  zoomPercent,
  onZoomIn,
  onZoomOut,
  onReset,
  className = '',
  compact = false,
}) => {
  return (
    <div
      className={`flex items-center gap-0.5 bg-app-card border border-app-line rounded-lg p-0.5 ${className}`}
    >
      <button
        onClick={onZoomOut}
        disabled={zoom <= 0.5}
        className="p-1 rounded transition-all duration-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer text-app-ink-500 hover:text-app-ink-text"
        title="Diminuir zoom"
      >
        <MagnifyingGlassMinus size={compact ? 12 : 14} />
      </button>

      <span
        className="font-mono select-none cursor-pointer transition-colors duration-100 text-[10px] min-w-[34px] text-center text-app-ink-400"
        onClick={onReset}
        title="Resetar zoom"
      >
        {zoomPercent}
      </span>

      <button
        onClick={onZoomIn}
        disabled={zoom >= 2.0}
        className="p-1 rounded transition-all duration-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer text-app-ink-500 hover:text-app-ink-text"
        title="Aumentar zoom"
      >
        <MagnifyingGlassPlus size={compact ? 12 : 14} />
      </button>

      <button
        onClick={onReset}
        className="p-1 rounded transition-all duration-100 cursor-pointer text-app-ink-500 hover:text-app-ink-text"
        title="Resetar zoom"
      >
        <ArrowsOut size={compact ? 11 : 13} />
      </button>
    </div>
  );
};

export default ZoomBar;
