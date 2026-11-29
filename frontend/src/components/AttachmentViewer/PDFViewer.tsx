// PDFViewer.tsx — paginação sob demanda com indicador "página X de Y"
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import { Attachment } from '../../hooks/useAttachmentViewer';
import api, { getAttachmentUrl } from '../../lib/api';
import { Spinner, CaretLeft, CaretRight } from '@phosphor-icons/react';
import { UseZoomReturn } from '../../hooks/useZoom';
import logger from '../../lib/logger';

pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

interface Props {
  attachment: Attachment;
  zoomControls: UseZoomReturn;
}

const PDFViewer: React.FC<Props> = ({ attachment, zoomControls }) => {
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const { zoom, bindWheel } = zoomControls;

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;

    const fetchPdf = async () => {
      try {
        setLoading(true);
        const response = await api.get(`/attachment/${attachment.id}`, { responseType: 'blob' });
        if (cancelled) return;
        objectUrl = URL.createObjectURL(response.data);
        setPdfUrl(objectUrl);
      } catch (err) {
        if (!cancelled) {
          logger.error('PDF fetch error:', err);
          setError('Falha ao carregar o PDF.');
          setLoading(false);
        }
      }
    };

    fetchPdf();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [attachment.id]);

  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
    setPageNumber(1);
    setLoading(false);
  };

  const prevPage = useCallback(() => setPageNumber((p) => Math.max(1, p - 1)), []);
  const nextPage = useCallback(() => setPageNumber((p) => Math.min(numPages, p + 1)), [numPages]);

  // Keyboard navigation within the PDF modal
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') prevPage();
      if (e.key === 'ArrowRight') nextPage();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [prevPage, nextPage]);

  const baseWidth = 800;

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4 text-center">
        <p className="text-sm text-app-coral">{error}</p>
        <a
          href={getAttachmentUrl(attachment.id)}
          download
          className="text-[12px] text-app-accent hover:underline"
        >
          Baixar {attachment.filename}
        </a>
      </div>
    );
  }

  return (
    <div
      data-pdf-viewer="true"
      className="relative flex flex-col items-center bg-app-bg w-full h-full max-h-full overflow-auto"
      ref={containerRef}
      {...bindWheel}
    >
      {/* Page controls */}
      {numPages > 1 && (
        <div className="sticky top-2 z-10 self-center flex items-center gap-2 bg-app-card/90 backdrop-blur border border-app-line rounded-full px-3 py-1.5 shadow-sm mb-4">
          <button
            onClick={prevPage}
            disabled={pageNumber <= 1}
            className="p-1 rounded-full hover:bg-app-hover text-app-ink-400 hover:text-app-ink-text disabled:opacity-30 transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50"
            aria-label="Página anterior"
          >
            <CaretLeft size={14} />
          </button>
          <span className="font-mono text-[11px] tabular-nums font-bold text-app-ink-text px-1">
            {pageNumber} / {numPages}
          </span>
          <button
            onClick={nextPage}
            disabled={pageNumber >= numPages}
            className="p-1 rounded-full hover:bg-app-hover text-app-ink-400 hover:text-app-ink-text disabled:opacity-30 transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50"
            aria-label="Próxima página"
          >
            <CaretRight size={14} />
          </button>
        </div>
      )}

      {loading && !pdfUrl && (
        <div className="flex items-center gap-2 text-app-ink-400 py-8">
          <Spinner size={18} className="animate-spin" />
          <span className="text-sm">Baixando PDF…</span>
        </div>
      )}

      {pdfUrl && (
        <Document
          file={pdfUrl}
          onLoadSuccess={onDocumentLoadSuccess}
          onLoadError={(e) => {
            logger.error('PDF render error:', e);
            setError('Erro ao renderizar o PDF.');
          }}
          loading={
            <div className="skeleton w-[800px] h-[1050px] max-w-[90vw] rounded opacity-40 my-4" />
          }
        >
          <Page
            key={`page_${pageNumber}`}
            pageNumber={pageNumber}
            width={baseWidth * zoom}
            renderAnnotationLayer={false}
            renderTextLayer={false}
            className="shadow-lg border border-app-line bg-white"
          />
        </Document>
      )}
    </div>
  );
};

export default PDFViewer;
