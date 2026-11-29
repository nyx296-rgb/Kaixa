// SpreadsheetViewer.tsx
import React, { useEffect, useState, useRef } from 'react';
import DOMPurify from 'dompurify';
import { Attachment } from '../../hooks/useAttachmentViewer';
import api, { getAttachmentPreviewUrl, getAttachmentUrl } from '../../lib/api';
import { Spinner } from '@phosphor-icons/react';
import { UseZoomReturn } from '../../hooks/useZoom';
import logger from '../../lib/logger';

interface Props {
  attachment: Attachment;
  zoomControls: UseZoomReturn;
}

const SpreadsheetViewer: React.FC<Props> = ({ attachment, zoomControls }) => {
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [csvRows, setCsvRows] = useState<string[][]>([]);
  const [xlsxHtml, setXlsxHtml] = useState<string>('');
  const containerRef = useRef<HTMLDivElement>(null);

  const { zoom, bindWheel } = zoomControls;

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        setLoading(true);
        setError(null);

        if (attachment.mime_type === 'text/csv') {
          const src = getAttachmentPreviewUrl(attachment.id);
          const res = await fetch(src);
          const txt = await res.text();
          if (cancelled) return;
          const rows = txt.trim().split('\n').map((line) => line.split(','));
          setCsvRows(rows);
        } else {
          // XLSX: use backend converter
          const response = await api.get(`/attachment/${attachment.id}`, { responseType: 'blob' });
          if (cancelled) return;
          const fileContent = response.data;

          const formData = new FormData();
          formData.append('file', fileContent, attachment.filename);
          formData.append('mime_type', attachment.mime_type);

          const convertResponse = await api.post('/convert/office', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });

          if (cancelled) return;
          if (convertResponse.data.html) {
            setXlsxHtml(DOMPurify.sanitize(convertResponse.data.html, {
              USE_PROFILES: { html: true },
              ADD_TAGS: ['table', 'thead', 'tbody', 'tr', 'th', 'td', 'div', 'span'],
              ADD_ATTR: ['style', 'class', 'colspan', 'rowspan'],
            }));
          } else {
            setError('Conversão falhou');
          }
        }
      } catch (err) {
        if (!cancelled) {
          logger.error('Spreadsheet load error:', err);
          setError('Falha ao carregar planilha');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [attachment.id, attachment.mime_type]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-app-ink-400 p-4">
        <Spinner size={20} />
        Carregando planilha…
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4 text-center">
        <p className="text-sm text-app-coral">{error}</p>
        <a href={getAttachmentUrl(attachment.id)} download className="text-[12px] text-app-accent hover:text-app-accent/80 underline">
          Download {attachment.filename}
        </a>
      </div>
    );
  }

  // Common Header with ZoomBar
  // Removed local header with ZoomBar since it's global now

  // XLSX rendered via backend HTML
  if (xlsxHtml) {
    return (
      <div className="flex flex-col h-full max-h-[80vh] bg-app-bg overflow-hidden focus-visible:ring-2 focus-visible:ring-app-accent/50 active:scale-95" ref={containerRef} {...bindWheel}>
        <div className="flex-1 overflow-auto p-4">
          <div
            className="spreadsheet-content origin-top-left"
            style={{ transform: `scale(${zoom})`, width: `${100 / zoom}%` }}
            dangerouslySetInnerHTML={{ __html: xlsxHtml }}
          />
        </div>
        <style>{`
          .spreadsheet-content { color: var(--text-primary); transition: transform 0.15s ease; }
          .spreadsheet-content .sheet { margin-bottom: 24px; }
          .spreadsheet-content .sheet-title {
            font-size: 14px; font-weight: 600; color: var(--text-primary);
            margin-bottom: 8px; padding: 4px 0;
            border-bottom: 1px solid var(--border-primary);
          }
          .spreadsheet-content .table-wrapper { overflow-x: auto; }
          .spreadsheet-content table { width: 100%; border-collapse: collapse; font-size: 12px; }
          .spreadsheet-content th {
            background: var(--bg-secondary); color: var(--text-primary);
            padding: 6px 10px; text-align: left; white-space: nowrap;
            border: 1px solid var(--border-primary); font-weight: 600;
            position: sticky; top: 0; z-index: 10;
          }
          .spreadsheet-content td {
            padding: 4px 10px; white-space: nowrap;
            border: 1px solid var(--border-primary);
          }
          .spreadsheet-content tr:nth-child(even) td { background: var(--bg-hover); }
          .spreadsheet-content tr:hover td { background: var(--bg-secondary); }
        `}</style>
      </div>
    );
  }

  // CSV fallback: client-side table
  return (
    <div className="flex flex-col h-full max-h-[80vh] bg-app-bg overflow-hidden" ref={containerRef} {...bindWheel}>
      <div className="flex-1 overflow-auto p-4">
        <div className="origin-top-left" style={{ transform: `scale(${zoom})`, width: `${100 / zoom}%`, transition: 'transform 0.15s ease' }}>
          <table className="w-full border-collapse text-[12px]">
            <thead>
              {csvRows.length > 0 && (
                <tr>
                  {csvRows[0].map((cell, j) => (
                    <th key={j} className="bg-app-card text-app-ink-text px-2 py-1.5 text-left border border-app-line font-semibold sticky top-0 z-10 shadow-sm">
                      {cell}
                    </th>
                  ))}
                </tr>
              )}
            </thead>
            <tbody>
              {csvRows.slice(1).map((row, i) => (
                <tr key={i} className={i % 2 === 0 ? 'bg-app-bg' : 'bg-app-hover hover:bg-app-panel'}>
                  {row.map((cell, j) => (
                    <td key={j} className="px-2 py-1 border border-app-line text-app-ink-400">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default SpreadsheetViewer;
