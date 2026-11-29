// AttachmentViewerModal.tsx — com navegação ←/→ entre anexos
import React, { useEffect, useCallback } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';
import { useAttachmentViewer } from '../../hooks/useAttachmentViewer';
import { getAttachmentUrl } from '../../lib/api';
import api from '../../lib/api';
import ImageViewer from './ImageViewer';
import PDFViewer from './PDFViewer';
import TextViewer from './TextViewer';
import SpreadsheetViewer from './SpreadsheetViewer';
import OfficeViewer from './OfficeViewer';
import HtmlViewer from './HtmlViewer';
import {
  X,
  DownloadSimple as Download,
  ArrowSquareOut as ExternalLink,
  CaretLeft,
  CaretRight,
} from '@phosphor-icons/react';
import { useZoom } from '../../hooks/useZoom';
import ZoomBar from '../ZoomBar';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const AttachmentViewerModal: React.FC = () => {
  const { isOpen, selectedAttachment, attachmentList, closeViewer, navigateTo } =
    useAttachmentViewer();

  const zoomControls = useZoom({ min: 0.2, max: 5.0, step: 0.2, initial: 1.0 });
  const { zoom, zoomPercent, zoomIn, zoomOut, resetZoom } = zoomControls;

  const currentIndex = attachmentList.findIndex((a) => a.id === selectedAttachment?.id);
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex >= 0 && currentIndex < attachmentList.length - 1;

  const goToPrev = useCallback(() => {
    if (hasPrev) {
      navigateTo(attachmentList[currentIndex - 1]);
      resetZoom();
    }
  }, [hasPrev, currentIndex, attachmentList, navigateTo, resetZoom]);

  const goToNext = useCallback(() => {
    if (hasNext) {
      navigateTo(attachmentList[currentIndex + 1]);
      resetZoom();
    }
  }, [hasNext, currentIndex, attachmentList, navigateTo, resetZoom]);

  // Keyboard navigation (arrow keys) — only when modal is open
  useEffect(() => {
    if (!isOpen || attachmentList.length <= 1) return;
    const handler = (e: KeyboardEvent) => {
      // Don't interfere with PDFViewer's own arrow handling
      if (e.target instanceof HTMLElement && e.target.closest('[data-pdf-viewer]')) return;
      if (e.key === 'ArrowLeft') goToPrev();
      if (e.key === 'ArrowRight') goToNext();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isOpen, goToPrev, goToNext, attachmentList.length]);

  const renderContent = () => {
    if (!selectedAttachment) return null;
    const { mime_type } = selectedAttachment;
    if (mime_type.startsWith('image/'))
      return <ImageViewer attachment={selectedAttachment} zoomControls={zoomControls} />;
    if (mime_type === 'application/pdf')
      return <PDFViewer attachment={selectedAttachment} zoomControls={zoomControls} />;
    if (mime_type === 'text/html' || mime_type === 'application/xhtml+xml')
      return <HtmlViewer attachment={selectedAttachment} zoomControls={zoomControls} />;
    if (
      mime_type.startsWith('text/') ||
      mime_type === 'application/json' ||
      mime_type === 'application/xml'
    )
      return <TextViewer attachment={selectedAttachment} zoomControls={zoomControls} />;
    if (
      mime_type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      mime_type === 'application/vnd.ms-excel' ||
      mime_type === 'text/csv'
    )
      return <SpreadsheetViewer attachment={selectedAttachment} zoomControls={zoomControls} />;
    if (
      mime_type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      mime_type === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' ||
      mime_type === 'application/msword' ||
      mime_type === 'application/vnd.ms-powerpoint'
    )
      return <OfficeViewer attachment={selectedAttachment} zoomControls={zoomControls} />;
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-app-ink-400">
        <p className="text-sm">Visualização não disponível para este tipo de arquivo.</p>
        <a
          href={getAttachmentUrl(selectedAttachment.id)}
          download={selectedAttachment.filename}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-app-accent/10 text-app-accent hover:bg-app-accent/20 transition-colors text-sm font-medium"
        >
          <Download size={16} />
          Baixar {selectedAttachment.filename}
        </a>
      </div>
    );
  };

  return (
    <Dialog.Root open={isOpen} onOpenChange={(open) => { if (!open) closeViewer(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="attachment-modal-overlay" />
        <Dialog.Content className="attachment-modal-content">
          <VisuallyHidden>
            <Dialog.Title>{selectedAttachment?.filename || 'Anexo'}</Dialog.Title>
            <Dialog.Description>Visualizador de anexo</Dialog.Description>
          </VisuallyHidden>

          {/* ── Header ── */}
          <div className="flex items-center justify-between px-4 h-12 border-b border-app-line bg-[var(--bg-secondary)] shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              {/* Prev / Next navigation */}
              {attachmentList.length > 1 && (
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    onClick={goToPrev}
                    disabled={!hasPrev}
                    className="p-1.5 rounded text-app-ink-500 hover:text-app-ink-text hover:bg-app-hover disabled:opacity-30 transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50"
                    title="Anexo anterior (←)"
                  >
                    <CaretLeft size={14} />
                  </button>
                  <span className="font-mono text-[10px] tabular-nums text-app-ink-500 px-1">
                    {currentIndex + 1}/{attachmentList.length}
                  </span>
                  <button
                    onClick={goToNext}
                    disabled={!hasNext}
                    className="p-1.5 rounded text-app-ink-500 hover:text-app-ink-text hover:bg-app-hover disabled:opacity-30 transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50"
                    title="Próximo anexo (→)"
                  >
                    <CaretRight size={14} />
                  </button>
                  <div className="w-px h-4 bg-app-line mx-1.5" />
                </div>
              )}

              <span className="text-[13px] text-app-ink-text truncate font-medium">
                {selectedAttachment?.filename}
              </span>
              {selectedAttachment && (
                <span className="font-mono text-[11px] text-app-ink-500 whitespace-nowrap shrink-0">
                  {formatBytes(selectedAttachment.size)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {selectedAttachment && (
                <>
                  <ZoomBar
                    zoom={zoom}
                    zoomPercent={zoomPercent}
                    onZoomIn={zoomIn}
                    onZoomOut={zoomOut}
                    onReset={resetZoom}
                    onFit={resetZoom}
                  />

                  <div className="w-px h-4 bg-app-line mx-1" />

                  {selectedAttachment.mime_type === 'text/html' && (
                    <a
                      href={api.getUri({ url: `/attachment/${selectedAttachment.id}/preview` })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded text-app-ink-500 hover:text-app-ink-text hover:bg-app-hover transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50"
                      title="Abrir em nova aba"
                    >
                      <ExternalLink size={15} />
                    </a>
                  )}

                  <a
                    href={getAttachmentUrl(selectedAttachment.id)}
                    download={selectedAttachment.filename}
                    className="p-1.5 rounded text-app-ink-500 hover:text-app-ink-text hover:bg-app-hover transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50"
                    title="Baixar arquivo"
                  >
                    <Download size={15} />
                  </a>
                </>
              )}

              <div className="w-px h-4 bg-app-line mx-0.5" />

              <Dialog.Close
                className="p-1.5 rounded text-app-ink-500 hover:text-app-ink-text hover:bg-app-hover transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-app-accent/50"
                aria-label="Fechar"
              >
                <X size={15} />
              </Dialog.Close>
            </div>
          </div>

          {/* ── Content ── */}
          <div className="flex-1 overflow-auto p-4 bg-app-bg">
            {renderContent()}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export default AttachmentViewerModal;
