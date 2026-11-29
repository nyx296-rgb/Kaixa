// TextViewer.tsx — tema adaptativo via tokens CSS
import React, { useEffect, useState, useRef } from 'react';
import { Attachment } from '../../hooks/useAttachmentViewer';
import api from '../../lib/api';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { UseZoomReturn } from '../../hooks/useZoom';
import logger from '../../lib/logger';
import { TextAlignLeft, ListNumbers, Copy } from '@phosphor-icons/react';

interface Props {
  attachment: Attachment;
  zoomControls: UseZoomReturn;
}

function useDarkMode(): boolean {
  const [dark, setDark] = useState(
    () => document.documentElement.getAttribute('data-theme') === 'dark'
  );
  useEffect(() => {
    const obs = new MutationObserver(() => {
      setDark(document.documentElement.getAttribute('data-theme') === 'dark');
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);
  return dark;
}

const languageMap: Record<string, string> = {
  'application/json': 'json',
  'application/xml': 'xml',
  'text/css': 'css',
  'text/html': 'html',
  'text/javascript': 'javascript',
  'application/javascript': 'javascript',
  'text/plain': 'text',
  'text/markdown': 'markdown',
  'text/csv': 'csv',
  default: 'text',
};

const TextViewer: React.FC<Props> = ({ attachment, zoomControls }) => {
  const [content, setContent] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const containerRef = useRef<HTMLDivElement>(null);
  const [wordWrap, setWordWrap] = useState(true);
  const [showLineNumbers, setShowLineNumbers] = useState(true);
  const [copied, setCopied] = useState(false);
  const isDark = useDarkMode();

  const { zoom, bindWheel } = zoomControls;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api.get(`/attachment/${attachment.id}?inline=true`, { responseType: 'text' })
      .then((res) => {
        if (cancelled) return;
        const txt = typeof res.data === 'string' ? res.data : JSON.stringify(res.data, null, 2);
        setContent(txt);
        setLoading(false);
      })
      .catch((e) => {
        if (!cancelled) {
          logger.error('Text load error:', e);
          setContent('Erro ao carregar o arquivo de texto.');
          setLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, [attachment.id]);

  const lang = languageMap[attachment.mime_type] || languageMap['default'];
  const baseFontSize = 13;
  const currentFontSize = Math.round(baseFontSize * zoom);

  const syntaxTheme = isDark ? oneDark : oneLight;

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="relative p-4 max-w-full h-full overflow-auto bg-app-bg rounded-lg flex flex-col gap-2"
      ref={containerRef}
      {...bindWheel}
    >
      {/* Toolbar */}
      <div className="sticky top-0 right-0 z-10 self-end mb-1 flex items-center gap-1.5 bg-app-card/90 backdrop-blur border border-app-line rounded px-1.5 py-1 shadow-sm">
        <button
          onClick={() => setWordWrap(!wordWrap)}
          className={`p-1.5 rounded transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50 ${wordWrap ? 'bg-app-accent/15 text-app-accent' : 'text-app-ink-400 hover:text-app-ink-text hover:bg-app-hover'}`}
          title="Quebra de linha"
        >
          <TextAlignLeft size={15} />
        </button>
        <button
          onClick={() => setShowLineNumbers(!showLineNumbers)}
          className={`p-1.5 rounded transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50 ${showLineNumbers ? 'bg-app-accent/15 text-app-accent' : 'text-app-ink-400 hover:text-app-ink-text hover:bg-app-hover'}`}
          title="Numerar linhas"
        >
          <ListNumbers size={15} />
        </button>
        <div className="w-px h-3.5 bg-app-line mx-0.5" />
        <button
          onClick={handleCopy}
          className="p-1.5 rounded flex items-center gap-1 text-app-ink-400 hover:text-app-ink-text hover:bg-app-hover transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50"
          title="Copiar"
        >
          <Copy size={15} />
          {copied && <span className="text-[10px] font-bold">Copiado!</span>}
        </button>
      </div>

      {loading ? (
        <div className="flex-1 flex items-center justify-center text-app-ink-400 text-sm">
          Carregando…
        </div>
      ) : (
        <div className="flex-1" style={{ fontSize: `${currentFontSize}px` }}>
          <SyntaxHighlighter
            language={lang}
            style={syntaxTheme}
            wrapLongLines={wordWrap}
            showLineNumbers={showLineNumbers}
            customStyle={{ margin: 0, borderRadius: '4px', fontSize: 'inherit', background: 'transparent' }}
            codeTagProps={{ style: { fontSize: 'inherit' } }}
          >
            {content}
          </SyntaxHighlighter>
        </div>
      )}
    </div>
  );
};

export default TextViewer;
