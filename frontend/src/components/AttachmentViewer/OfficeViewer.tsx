// OfficeViewer.tsx
import React, { useEffect, useState } from 'react';
import DOMPurify from 'dompurify';
import { Attachment } from '../../hooks/useAttachmentViewer';
import api, { getAttachmentUrl } from '../../lib/api';
import { Spinner } from '@phosphor-icons/react';
import { UseZoomReturn } from '../../hooks/useZoom';
import logger from '../../lib/logger';

interface OfficeViewerProps {
  attachment: Attachment;
  zoomControls?: UseZoomReturn;
}

const OfficeViewer: React.FC<OfficeViewerProps> = ({ attachment }) => {
  const [html, setHtml] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const fetchAndConvert = async () => {
      try {
        setLoading(true);
        setError(null);

        const response = await api.get(`/attachment/${attachment.id}`, {
          responseType: 'blob'
        });

        if (cancelled) return;
        const blob = response.data;

        const formData = new FormData();
        formData.append('file', blob, attachment.filename);
        formData.append('mime_type', attachment.mime_type);

        const convertResponse = await api.post('/convert/office', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });

        if (cancelled) return;
        if (convertResponse.data.html) {
          setHtml(DOMPurify.sanitize(convertResponse.data.html, {
            USE_PROFILES: { html: true },
            ADD_TAGS: ['img'],
            ADD_ATTR: ['src', 'alt', 'style', 'class'],
          }));
        } else {
          setError('Conversão falhou');
        }
      } catch (err) {
        if (!cancelled) {
          logger.error('Office conversion error:', err);
          setError('Falha ao converter documento');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchAndConvert();
    return () => { cancelled = true; };
  }, [attachment]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3 text-app-ink-400">
        <Spinner size={28} />
        <p className="text-sm">Convertendo documento…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4 text-center">
        <p className="text-sm text-app-coral">{error}</p>
        <a
          href={getAttachmentUrl(attachment.id)}
          download
          className="text-[12px] text-app-accent hover:text-app-accent/80 underline"
        >
          Download {attachment.filename}
        </a>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full max-h-[80vh] bg-app-bg rounded-lg overflow-hidden focus-visible:ring-2 focus-visible:ring-app-accent/50 active:scale-95">

      <div
        className="flex-1 overflow-auto p-6 office-content"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      <style>{`
        .office-content { color: var(--text-primary); font-size: 14px; line-height: 1.7; }
        .office-content h1, .office-content h2, .office-content h3,
        .office-content h4, .office-content h5, .office-content h6 {
          color: var(--text-primary); margin: 1.2em 0 0.5em; font-weight: 600;
        }
        .office-content h1 { font-size: 1.5em; border-bottom: 1px solid var(--border-primary); padding-bottom: 0.3em; }
        .office-content h2 { font-size: 1.3em; }
        .office-content h3 { font-size: 1.15em; }
        .office-content .docx-title { font-size: 1.8em; text-align: center; margin-bottom: 1em; }
        .office-content .docx-subtitle { text-align: center; color: var(--text-secondary); font-size: 1.1em; margin-bottom: 2em; }
        .office-content p { margin: 0.5em 0; }
        .office-content blockquote {
          border-left: 3px solid var(--accent-emerald); padding: 0.5em 1em; margin: 1em 0;
          background: rgba(31, 122, 91, 0.06); color: var(--text-secondary); border-radius: 0 4px 4px 0;
        }
        .office-content ul, .office-content ol { margin: 0.5em 0; padding-left: 1.5em; }
        .office-content li { margin: 0.3em 0; }
        .office-content ul { list-style: disc; }
        .office-content ol { list-style: decimal; }
        .office-content table { width: 100%; border-collapse: collapse; margin: 1em 0; font-size: 13px; }
        .office-content th {
          background: var(--bg-secondary); color: var(--text-primary); text-align: left;
          padding: 8px 12px; border: 1px solid var(--border-primary); font-weight: 600;
        }
        .office-content td { padding: 6px 12px; border: 1px solid var(--border-primary); }
        .office-content tr:nth-child(even) td { background: var(--bg-hover); }
        .office-content img { max-width: 100%; border-radius: 4px; margin: 0.5em 0; }
        .office-content strong { color: var(--text-primary); }
        .office-content em { color: var(--text-secondary); }
        .office-content u { text-decoration-color: var(--accent-emerald); }
        .office-content a { color: var(--accent-blue); }
        .office-content .slide {
          background: var(--bg-elevated); border: 1px solid var(--border-primary);
          border-radius: 6px; padding: 24px; margin: 16px 0;
        }
        .office-content .slide-number {
          font-size: 11px; color: var(--text-tertiary); margin-bottom: 12px; text-transform: uppercase; letter-spacing: 1px;
        }
        .office-content .slide-title { color: var(--text-primary); font-size: 1.3em; margin-bottom: 0.5em; }
      `}</style>
    </div>
  );
};

export default OfficeViewer;
