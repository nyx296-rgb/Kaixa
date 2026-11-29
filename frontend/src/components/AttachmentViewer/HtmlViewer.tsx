// HtmlViewer.tsx
import React, { useEffect, useState, useRef } from 'react';
import { Attachment } from '../../hooks/useAttachmentViewer';
import api, { getAttachmentPreviewUrl } from '../../lib/api';
import DOMPurify from 'dompurify';
import { UseZoomReturn } from '../../hooks/useZoom';
import logger from '../../lib/logger';

interface Props {
  attachment: Attachment;
  zoomControls: UseZoomReturn;
}

const HtmlViewer: React.FC<Props> = ({ attachment, zoomControls }) => {
  const [html, setHtml] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const { zoom, bindWheel } = zoomControls;

  useEffect(() => {
    let cancelled = false;
    api.get(`/attachment/${attachment.id}?inline=true`, { responseType: 'text' })
      .then((res) => {
        if (cancelled) return;
        const raw = typeof res.data === 'string' ? res.data : JSON.stringify(res.data);
        const sanitized = DOMPurify.sanitize(raw, {
          USE_PROFILES: { html: true },
          ADD_TAGS: ['img'],
          ADD_ATTR: ['src', 'alt', 'style', 'class', 'target'],
        });
        setHtml(sanitized);
        setLoading(false);
      })
      .catch((e) => {
        if (!cancelled) {
          logger.error('HTML load error:', e);
          setError('Erro ao carregar conteúdo HTML.');
          setLoading(false);
        }
      });
      
    return () => { cancelled = true; };
  }, [attachment.id]);

  const srcdoc = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<base target="_blank">
<style>
  body { margin: 0; padding: 8px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
  img { max-width: 100%; height: auto; }
  a { color: #60a5fa; }
</style>
</head>
<body>${html}</body>
</html>`;

  return (
    <div
      className="relative p-4 max-w-full max-h-[80vh] overflow-auto bg-app-bg rounded-lg flex flex-col"
      ref={containerRef}
      {...bindWheel}
    >


      {loading ? (
        <div className="text-app-ink-400">Carregando HTML…</div>
      ) : error ? (
        <div className="text-app-coral">{error}</div>
      ) : (
        <div className="flex-1" style={{ transform: `scale(${zoom})`, transformOrigin: 'top left' }}>
          <iframe
            srcDoc={srcdoc}
            sandbox="allow-same-origin"
            title={attachment.filename}
            className="w-full border-0 rounded bg-[var(--iframe-bg,white)] min-h-[60vh]"
            style={{ height: '70vh' }}
          />
        </div>
      )}
    </div>
  );
};

export default HtmlViewer;
