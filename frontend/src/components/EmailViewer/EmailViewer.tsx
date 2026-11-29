// components/EmailViewer/EmailViewer.tsx
// Email detail viewer with sandboxed HTML rendering

import React, { useRef, useEffect, useState } from 'react';
import {
  FilePdf, FileArchive, Download, Eye, Warning,
  CaretRight, FileText, Image, FileXls,
  FileDoc, Globe, Files, MagnifyingGlassPlus,
  MagnifyingGlassMinus, ArrowsOut, Printer, DotsThreeOutline,
  ShieldCheck, ArrowLeft, Archive, Trash, ArrowUUpLeft, X,
  BookOpen, Info, Copy, Check
} from '@phosphor-icons/react';
import { useEmailStore } from '../../store/emailStore';
import { getAttachmentUrl } from '../../lib/api';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import DOMPurify from 'dompurify';
import { useAttachmentViewer } from '../../hooks/useAttachmentViewer';
import AttachmentViewerModal from '../AttachmentViewer/AttachmentViewerModal';
import { useZoom } from '../../hooks/useZoom';
import { useTextHighlight } from '../../hooks/useTextHighlight';
import TagPicker from '../TagPicker';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getInlineViewableType(filename: string, mimeType: string): 'image' | 'pdf' | 'text' | 'html' | 'spreadsheet' | 'office' | null {
  const name = filename.toLowerCase();
  const mime = mimeType.toLowerCase();

  if (mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(name)) {
    return 'image';
  }
  if (mime === 'application/pdf' || name.endsWith('.pdf')) {
    return 'pdf';
  }
  if (mime === 'text/html' || /\.(html?|xhtml)$/i.test(name)) {
    return 'html';
  }
  if (
    mime.startsWith('text/') ||
    mime === 'application/json' ||
    /\.(txt|log|json|csv|xml|ini|md)$/i.test(name)
  ) {
    return 'text';
  }
  if (
    mime === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    mime === 'text/csv' ||
    /\.(xlsx?|csv)$/i.test(name)
  ) {
    return 'spreadsheet';
  }
  if (
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    mime === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' ||
    /\.(docx?|pptx?)$/i.test(name)
  ) {
    return 'office';
  }
  return null;
}

function EmailHeader({
  onExportPdf,
  onExportZip,
  onPrint,
  onToggleMeta,
  showMeta,
  isZipping,
  hasAttachments,
  readingMode,
  setReadingMode,
}: {
  onExportPdf: () => void;
  onExportZip: () => void;
  onPrint: () => void;
  onToggleMeta: () => void;
  showMeta: boolean;
  isZipping: boolean;
  hasAttachments: boolean;
  readingMode: boolean;
  setReadingMode: (r: boolean) => void;
}) {
  const email = useEmailStore((s) => s.emailDetail);
  const selectedFolderPath = useEmailStore((s) => s.selectedFolderPath);
  const activeMailbox = useEmailStore((s) => s.activeMailbox);
  const viewMode = useEmailStore((s) => s.viewMode);
  const archiveEmail = useEmailStore((s) => s.archiveEmail);
  const trashEmail = useEmailStore((s) => s.trashEmail);
  const restoreEmail = useEmailStore((s) => s.restoreEmail);
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!email) return null;

  const dateStr = email.date_ts
    ? format(new Date(email.date_ts * 1000), "dd 'de' MMMM 'de' yyyy 'às' HH:mm", { locale: ptBR })
    : 'Data desconhecida';

  const folderName = selectedFolderPath?.split('/').pop() || 'Caixa de Entrada';
  const mailboxName = activeMailbox?.name || 'Mailbox Principal';
  const senderInitials = email.sender?.substring(0, 2).toUpperCase() || '??';

  return (
    <>
      {/* Top Bar: Breadcrumb + Actions */}
      <div className="px-5 py-2 bg-app-bg border-b border-app-line flex items-center gap-2 overflow-hidden shrink-0">
        <div className="hidden md:flex items-center gap-2 flex-shrink-0">
          <span>{mailboxName}</span>
          <CaretRight size={10} />
          <span>{folderName}</span>
          <CaretRight size={10} className="text-app-accent" />
        </div>
        <span className="text-app-ink-300 truncate">{email.subject || '(Sem assunto)'}</span>

        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={() => setReadingMode(!readingMode)}
            className={`btn btn-ghost text-[10px] px-2.5 h-6 rounded-sm flex items-center gap-1 transition-colors ${
              readingMode ? 'bg-app-accent/10 border-app-accent/30 text-app-accent' : 'text-app-ink-500 hover:text-app-ink-text hover:bg-app-hover'
            }`}
            title="Modo leitura"
          >
            <BookOpen size={12} />
            Modo leitura
          </button>
          <button
            onClick={onExportPdf}
            className="btn btn-ghost text-[10px] px-2.5 h-6 rounded-sm flex items-center gap-1 transition-colors"
            title="Exportar PDF (P)"
          >
            <FilePdf size={13} /> PDF
          </button>
          <button
            onClick={() => useEmailStore.getState().setMobilePanelView('list')}
            className="btn btn-ghost text-[10px] px-2.5 h-6 rounded-sm flex items-center gap-1 transition-colors"
            title="Original (EML)"
          >
            <Globe size={13} /> Original
          </button>
          <button
            onClick={() => setShowMenu(!showMenu)}
            className="btn btn-ghost text-[10px] px-2.5 h-6 rounded-sm flex items-center gap-1 transition-colors"
            title="Mais ações"
          >
            <DotsThreeOutline size={13} />
          </button>
        </div>
      </div>

      {/* Viewer Header */}
      <div className="px-5 py-3.5 border-b border-app-line bg-app-bg shrink-0 space-y-2">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-[16px] font-semibold text-app-ink-text leading-snug">
              {email.subject || '(Sem assunto)'}
            </h2>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-app-ink-400 mt-1">
              <span>
                <span className="text-app-ink-500">De:</span>{' '}
                <span className="text-app-ink-text font-medium">{email.sender}</span>
              </span>
              <span className="text-app-line">·</span>
              <span className="truncate">
                <span className="text-app-ink-500">Para:</span>{' '}
                {email.recipients?.join(', ')}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={onExportPdf}
              className="btn btn-ghost text-[12px] h-7 px-2.5"
              title="Exportar PDF (P)"
            >
              <FilePdf size={14} /> PDF
            </button>
            {hasAttachments && (
              <button
                onClick={onExportZip}
                disabled={isZipping}
                className="btn btn-ghost text-[12px] h-7 px-2.5 disabled:opacity-50"
                title="Exportar anexos em ZIP"
              >
                <FileArchive size={14} /> {isZipping ? 'ZIP…' : 'ZIP'}
              </button>
            )}
            <span className="w-px h-4 bg-app-line mx-0.5" aria-hidden="true" />
            <button
              onClick={onToggleMeta}
              className={`w-7 h-7 rounded-sm flex items-center justify-center transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50 ${
                showMeta
                  ? 'bg-app-hover text-app-accent'
                  : 'text-app-ink-500 hover:text-app-ink-text hover:bg-app-hover'
              }`}
              title="Metadados técnicos"
            >
              <Info size={15} />
            </button>
            <button
              onClick={onPrint}
              className="w-7 h-7 rounded-sm flex items-center justify-center text-app-ink-500 hover:text-app-ink-text hover:bg-app-hover transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50"
              title="Imprimir"
            >
              <Printer size={15} />
            </button>
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setShowMenu(!showMenu)}
                className="w-7 h-7 rounded-sm flex items-center justify-center text-app-ink-500 hover:text-app-ink-text hover:bg-app-hover transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50"
                title="Mais ações"
              >
                <DotsThreeOutline size={15} />
              </button>
              {showMenu && (
                <div className="absolute right-0 top-8 z-50 w-44 bg-app-card border border-app-line rounded-sm shadow-md py-1">
                  {viewMode === 'normal' && (
                    <>
                      <button
                        onClick={() => { archiveEmail(email.id); setShowMenu(false); }}
                        className="w-full flex items-center gap-2.5 px-3 py-1.5 text-[12.5px] text-app-ink-text hover:bg-app-hover transition-colors"
                      >
                        <Archive size={14} className="text-app-ink-400" />
                        Arquivar
                      </button>
                      <button
                        onClick={() => { trashEmail(email.id); setShowMenu(false); }}
                        className="w-full flex items-center gap-2.5 px-3 py-1.5 text-[12.5px] text-app-coral hover:bg-app-hover transition-colors"
                      >
                        <Trash size={14} />
                        Excluir
                      </button>
                    </>
                  )}
                  {(viewMode === 'archived' || viewMode === 'trash') && (
                    <button
                      onClick={() => { restoreEmail(email.id); setShowMenu(false); }}
                      className="w-full flex items-center gap-2.5 px-3 py-1.5 text-[12.5px] text-app-ink-text hover:bg-app-hover transition-colors"
                    >
                      <ArrowUUpLeft size={14} className="text-app-ink-400" />
                      Restaurar
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4">
          <TagPicker emailId={email.id} emailTags={email.tags || []} />
          <span className="font-mono text-[12px] text-app-ink-500 whitespace-nowrap shrink-0">
            {dateStr}
          </span>
        </div>
      </div>
    </>
  );
}

function getFileIcon(filename: string, mimeType: string) {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  if (mimeType.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(filename)) {
    return { icon: <Image size={18} weight="fill" />, color: 'text-app-coral' };
  }
  if (mimeType === 'application/pdf' || ext === 'pdf') {
    return { icon: <FilePdf size={18} weight="fill" />, color: 'text-app-coral' };
  }
  if (/\.(xlsx?|csv)$/i.test(filename)) {
    return { icon: <FileXls size={18} weight="fill" />, color: 'text-app-accent' };
  }
  if (/\.(docx?|pptx?)$/i.test(filename)) {
    return { icon: <FileDoc size={18} weight="fill" />, color: 'text-blue-400' };
  }
  if (/\.(html?|xhtml)$/i.test(filename)) {
    return { icon: <Globe size={18} weight="fill" />, color: 'text-app-amber' };
  }
  if (/\.(zip|rar|7z|tar|gz)$/i.test(filename)) {
    return { icon: <Files size={18} weight="fill" />, color: 'text-app-ink-400' };
  }
  return { icon: <FileText size={18} weight="fill" />, color: 'text-app-ink-400' };
}

function AttachmentBar({ onPreview }: { onPreview: (att: any, list: any[]) => void }) {
  const email = useEmailStore((s) => s.emailDetail);
  if (!email?.attachments?.length) return null;

  return (
    <div className="px-5 py-2 border-b border-app-line bg-app-panel flex items-center gap-2.5 overflow-x-auto no-scrollbar shrink-0">
      <span className="font-mono text-[11px] font-medium text-app-ink-500 whitespace-nowrap">
        Anexos ({email.attachments.length})
      </span>
      <div className="flex items-center gap-1.5">
        {email.attachments.map((att) => {
          const viewableType = getInlineViewableType(att.filename, att.mime_type);
          const fileIcon = getFileIcon(att.filename, att.mime_type);

          return (
            <div
              key={att.id}
              onClick={() => viewableType && onPreview(att, email.attachments)}
              className={`flex items-center gap-2 px-2 py-1 rounded-sm bg-app-bg border border-app-line hover:border-app-accent/60 transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50 ${
                viewableType ? 'cursor-pointer' : ''
              }`}
            >
              <span className={fileIcon.color}>{fileIcon.icon}</span>
              <span className="text-[12px] font-medium text-app-ink-text truncate max-w-[150px]">{att.filename}</span>
              <span className="font-mono text-[11px] text-app-ink-500 tabular-nums">{formatBytes(att.size)}</span>
              <a
                href={getAttachmentUrl(att.id)}
                download={att.filename}
                onClick={(e) => e.stopPropagation()}
                className="p-0.5 rounded-sm text-app-ink-500 hover:text-app-accent transition-colors"
                title="Baixar"
              >
                <Download size={12} />
              </a>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function EmailMetaDrawer({ isOpen }: { isOpen: boolean }) {
  const email = useEmailStore((s) => s.emailDetail);
  const [copiedId, setCopiedId] = useState(false);

  if (!isOpen || !email) return null;

  const isoDate = email.date_ts ? new Date(email.date_ts * 1000).toISOString() : '—';

  const handleCopyId = () => {
    navigator.clipboard.writeText(email.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1800);
  };

  return (
    <div className="px-6 py-3 bg-app-bg border-b border-app-line text-[11px] font-mono space-y-1.5 shrink-0">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-app-ink-500 shrink-0">ID:</span>
          <span className="text-app-ink-300 truncate">{email.id}</span>
          <button
            onClick={handleCopyId}
            className="p-0.5 rounded text-app-ink-500 hover:text-app-accent transition-colors"
            title="Copiar ID"
          >
            {copiedId ? <Check size={12} className="text-app-emerald" /> : <Copy size={12} />}
          </button>
        </div>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-app-ink-500 shrink-0">Pasta:</span>
          <span className="text-app-ink-300 truncate">{email.folder_path}</span>
        </div>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-app-ink-500 shrink-0">Data ISO:</span>
          <span className="text-app-ink-300 truncate">{isoDate}</span>
        </div>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-app-ink-500 shrink-0">Importância:</span>
          <span className="text-app-ink-300">{email.importance || 'normal'}</span>
        </div>
        {email.cc && email.cc.length > 0 && (
          <div className="flex items-center gap-2 min-w-0 md:col-span-2">
            <span className="text-app-ink-500 shrink-0">CC:</span>
            <span className="text-app-ink-300 truncate">{email.cc.join(', ')}</span>
          </div>
        )}
        {email.bcc && email.bcc.length > 0 && (
          <div className="flex items-center gap-2 min-w-0 md:col-span-2">
            <span className="text-app-ink-500 shrink-0">BCC:</span>
            <span className="text-app-ink-300 truncate">{email.bcc.join(', ')}</span>
          </div>
        )}
        {email.parse_error && (
          <div className="flex items-center gap-2 min-w-0 md:col-span-2 text-app-coral">
            <span className="shrink-0">Parse error:</span>
            <span className="truncate">{email.parse_error}</span>
          </div>
        )}
      </div>
    </div>
  );
}

interface ProcessedResult {
  html: string;
  hasExternalImages: boolean;
}

function processAndSanitizeHtml(html: string, showImages: boolean): ProcessedResult {
  if (typeof window === 'undefined') return { html, hasExternalImages: false };

  let hasExternalImages = false;

  DOMPurify.removeAllHooks();

  DOMPurify.addHook('uponSanitizeElement', (node, data) => {
    if (data.tagName === 'img') {
      const el = node as Element;
      const src = el.getAttribute('src') || '';
      const isExternal = src.startsWith('http://') || src.startsWith('https://') || src.startsWith('//');
      if (isExternal) {
        hasExternalImages = true;
        if (!showImages) {
          el.setAttribute('data-blocked-src', src);
          el.setAttribute('src', "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='%23475569' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><rect width='18' height='18' x='3' y='3' rx='2' ry='2'/><circle cx='9' cy='9' r='2'/><path d='m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21'/></svg>");
          el.setAttribute('style', 'border: 1px dashed #334155; border-radius: 4px; padding: 8px; background-color: #1e293b;');
        }
      }
    }
  });

  DOMPurify.addHook('uponSanitizeAttribute', (node, data) => {
    if (data.attrName === 'style') {
      const style = data.attrValue || '';
      if (style.includes('url(') && (style.includes('http://') || style.includes('https://') || style.includes('//'))) {
        hasExternalImages = true;
        if (!showImages) {
          const newStyle = style.replace(/url\((['"]?)(https?:\/\/|\/\/)([^'")]+)\1\)/gi, 'url()');
          node.setAttribute('style', newStyle);
          node.setAttribute('data-blocked-bg', style);
          data.attrValue = newStyle;
        }
      }
    }
  });

  const cleanHtml = DOMPurify.sanitize(html, {
    ALLOWED_URI_REGEXP: /^(?:(?:(?:f|ht)tps?|mailto|tel|callto|cid|blob):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
    WHOLE_DOCUMENT: false,
    RETURN_DOM: false,
    ADD_ATTR: ['target', 'data-blocked-src', 'data-blocked-bg'],
  });

  DOMPurify.removeAllHooks();

  return {
    html: cleanHtml as string,
    hasExternalImages
  };
}

function EmailBody() {
  const email = useEmailStore((s) => s.emailDetail);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const bodyContainerRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<'html' | 'text'>('html');
  const [showExternalImages, setShowExternalImages] = useState(false);
  const [hasExternalImages, setHasExternalImages] = useState(false);
  const [readingMode, setReadingMode] = useState(true);
  const [processedHtml, setProcessedHtml] = useState('');

  const { zoom, zoomIn, zoomOut, resetZoom, zoomPercent, bindWheel } = useZoom({
    min: 0.5, max: 2.5, step: 0.1, initial: 1.0, scrollTarget: bodyContainerRef,
  });

  const {
    highlights, selectionRange, menuPos, handleSelection, addHighlight, removeHighlight, getHighlightedTextChunks, clearSelection
  } = useTextHighlight({
    emailId: email?.id || null,
    containerRef: bodyContainerRef,
    text: email?.body_text || '',
  });

  useEffect(() => {
    if (email && !email.body_html && email.body_text) {
      setViewMode('text');
    } else if (email && email.body_html) {
      setViewMode('html');
    }
  }, [email?.id]);

  useEffect(() => {
    setShowExternalImages(false);
    setHasExternalImages(false);
    clearSelection();
  }, [email?.id, viewMode]);

  useEffect(() => {
    if (!email) return;
    const { html, hasExternalImages: externalFound } = processAndSanitizeHtml(
      email.body_html || '',
      showExternalImages
    );
    setProcessedHtml(html);
    setHasExternalImages(externalFound);
  }, [email?.body_html, showExternalImages]);

  useEffect(() => {
    if (!iframeRef.current || !email) return;
    if (viewMode === 'html' && processedHtml) {
      const doc = iframeRef.current.contentDocument;
      if (doc) {
        const root = document.documentElement;
        const cs = getComputedStyle(root);
        const iframeBg = cs.getPropertyValue('--iframe-bg').trim() || '#0f1117';
        const iframeText = cs.getPropertyValue('--iframe-text').trim() || '#e4e4e7';
        const iframeLink = cs.getPropertyValue('--iframe-link').trim() || '#00d4aa';
        const iframeCodeBg = cs.getPropertyValue('--iframe-code-bg').trim() || '#1a1d27';
        const iframeBq = cs.getPropertyValue('--iframe-blockquote').trim() || '#2d3343';
        const iframeBqTx = cs.getPropertyValue('--iframe-blockquote-text').trim() || '#94a3b8';
        const isDarkTheme = root.getAttribute('data-theme') === 'dark';
        const readingModeCss = readingMode ? `
          * {
            background-color: transparent !important;
            color: inherit !important;
          }
          body {
            background-color: ${iframeBg} !important;
            color: ${iframeText} !important;
          }
          a { color: ${iframeLink} !important; }
        ` : '';
        doc.open();
        doc.write(`
          <!DOCTYPE html>
          <html>
          <head>
            <style>
              * { box-sizing: border-box; }
              html { color-scheme: ${isDarkTheme ? 'dark' : 'light'}; }
              body {
                font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, sans-serif;
                font-size: 15px;
                line-height: 1.65;
                color: ${iframeText};
                background: ${iframeBg};
                padding: 24px;
                margin: 0;
                word-wrap: break-word;
                overflow-wrap: break-word;
                transform: scale(${zoom});
                transform-origin: top left;
                width: ${100 / zoom}%;
                overflow-x: hidden;
              }
              a { color: ${iframeLink}; text-decoration: none; }
              a:hover { text-decoration: underline; }
              img { max-width: 100%; height: auto; border-radius: 4px; }
              table { max-width: 100%; border-collapse: collapse; }
              td, th { padding: 6px 8px; border: 1px solid ${iframeBq}; }
              pre, code {
                white-space: pre-wrap;
                font-family: 'IBM Plex Mono', monospace;
                font-size: 12px;
                background: ${iframeCodeBg};
                padding: 2px 5px;
                border-radius: 4px;
              }
              pre { padding: 12px 16px; }
              blockquote {
                border-left: 3px solid ${iframeBq};
                padding-left: 14px;
                margin: 10px 0;
                color: ${iframeBqTx};
              }
              hr { border: none; border-top: 1px solid ${iframeBq}; margin: 16px 0; }
              ${readingModeCss}
            </style>
          </head>
          <body>${processedHtml}</body>
          </html>
        `);
        doc.close();
      }
    }
  }, [email, viewMode, processedHtml, zoom, readingMode]);

  if (!email) return null;

  const hasHtml = !!email.body_html;
  const hasText = !!email.body_text;

  const textFontSize = Math.round(15 * zoom);

  return (
    <div className="flex-1 flex flex-col overflow-hidden" ref={bodyContainerRef}>
      {/* Privacy Warning Banner */}
      {hasHtml && hasExternalImages && !showExternalImages && (
        <div className="px-6 py-2 bg-app-amber/10 border-b border-app-amber/20 flex items-center justify-between">
          <div className="flex items-center gap-3 text-app-amber text-[11px] font-medium">
            <Warning size={16} />
            Imagens externas foram bloqueadas para proteger sua privacidade.
          </div>
          <button
            onClick={() => setShowExternalImages(true)}
            className="text-[11px] font-bold text-app-amber hover:underline"
          >
            Permitir imagens
          </button>
        </div>
      )}

      {/* Body content */}
      <div className="flex-1 relative overflow-hidden flex flex-col" onMouseUp={viewMode === 'text' ? handleSelection : undefined}>
        {viewMode === 'html' && hasHtml ? (
          <iframe
            ref={iframeRef}
            className="flex-1 w-full border-none bg-[var(--iframe-bg)]"
            title="Email body"
          />
        ) : hasText ? (
          <div className="flex-1 overflow-y-auto bg-[var(--iframe-bg)] p-8">
            <pre
              className="text-[var(--iframe-text)] whitespace-pre-wrap font-sans leading-relaxed transition-[font-size] duration-150"
              style={{ fontSize: `${textFontSize}px` }}
            >
              {getHighlightedTextChunks().map((chunk, i) => (
                chunk.highlight ? (
                  <mark
                    key={i}
                    className="relative group cursor-pointer"
                    style={{ backgroundColor: chunk.highlight.color === 'yellow' ? 'var(--accent-yellow)' : chunk.highlight.color, color: 'var(--text-primary)' }}
                    onClick={() => removeHighlight(chunk.highlight!.id)}
                    title="Clique para remover"
                  >
                    {chunk.text}
                  </mark>
                ) : (
                  <span key={i}>{chunk.text}</span>
                )
              ))}
            </pre>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center text-app-ink-500 text-xs">
            (Sem conteúdo para exibir)
          </div>
        )}

        {/* Selection Context Menu */}
        {menuPos && selectionRange && viewMode === 'text' && (
          <div
            className="fixed z-50 bg-app-card shadow-2xl rounded-full p-1.5 flex items-center gap-1"
            style={{ left: menuPos.x, top: menuPos.y, transform: 'translate(-50%, -100%)' }}
          >
            {['#facc15', '#4ade80', '#60a5fa', '#f472b6', '#a78bfa'].map((color) => (
              <button
                key={color}
                className="w-6 h-6 rounded-full hover:scale-110"
                style={{ backgroundColor: color }}
                onClick={(e) => {
                  e.stopPropagation();
                  addHighlight(color);
                }}
              />
            ))}
            <div className="h-4 w-px bg-app-line mx-1" />
            <button
              className="p-1 text-app-ink-500 hover:text-app-ink-text transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50"
              onClick={() => clearSelection()}
            >
              <Warning size={14} />
            </button>
          </div>
        )}
      </div>

      {/* Zoom & Reading Mode Controls */}
      <div className="px-4 py-2.5 border-t border-app-line bg-app-bg flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1.5">
          <button onClick={zoomOut} disabled={zoom <= 0.5} className="p-1.5 rounded hover:bg-app-card text-app-ink-500 hover:text-app-ink-text disabled:opacity-30 transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50" title="Reduzir zoom">
            <MagnifyingGlassMinus size={15} />
          </button>
          <span className="font-mono text-[11px] tabular-nums font-bold text-app-ink-500 w-12 text-center">{zoomPercent}</span>
          <button onClick={zoomIn} disabled={zoom >= 2.5} className="p-1.5 rounded hover:bg-app-card text-app-ink-500 hover:text-app-ink-text disabled:opacity-30 transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50" title="Aumentar zoom">
            <MagnifyingGlassPlus size={15} />
          </button>
          <button onClick={resetZoom} className="p-1.5 rounded hover:bg-app-card text-app-ink-500 hover:text-app-ink-text ml-1 transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50" title="Resetar zoom">
            <ArrowsOut size={15} />
          </button>
        </div>

        {hasHtml && viewMode === 'html' && (
          <button
            onClick={() => setReadingMode((r) => !r)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-bold border transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50 ${readingMode
              ? 'bg-app-accent/10 border-app-accent/30 text-app-accent'
              : 'bg-app-card border-app-line text-app-ink-400 hover:text-app-ink-text'
              }`}
            title="Adapta cores e fundo do HTML ao tema atual"
          >
            <BookOpen size={13} />
            Modo leitura
          </button>
        )}
      </div>
    </div>
  );
}

export default function EmailViewer() {
  const emailDetail = useEmailStore((s) => s.emailDetail);
  const isLoadingDetail = useEmailStore((s) => s.isLoadingDetail);
  const selectedEmailId = useEmailStore((s) => s.selectedEmailId);
  const exportSelectedPdf = useEmailStore((s) => s.exportSelectedPdf);
  const exportEmailZip = useEmailStore((s) => s.exportEmailZip);
  const { openViewer, closeViewer } = useAttachmentViewer();
  const [isZipping, setIsZipping] = useState(false);
  const [showMeta, setShowMeta] = useState(false);
  const [readingMode, setReadingMode] = useState(true);

  const handleExportZip = async () => {
    if (!selectedEmailId) return;
    setIsZipping(true);
    try { await exportEmailZip(selectedEmailId); }
    finally { setIsZipping(false); }
  };

  const handlePrint = () => {
    const email = useEmailStore.getState().emailDetail;
    if (!email) return;

    const bodyContent = email.body_html || email.body_text || '';
    const isHtml = !!email.body_html;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.top = '-9999px';
    iframe.style.left = '-9999px';
    iframe.style.width = '800px';
    iframe.style.height = '600px';
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) { document.body.removeChild(iframe); return; }

    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>${email.subject || 'Email'}</title>
        <style>
          body { font-family: Arial, sans-serif; font-size: 13px; line-height: 1.6; color: #333; padding: 20px; margin: 0; }
          img { max-width: 100%; height: auto; }
          table { border-collapse: collapse; width: 100%; }
          td, th { padding: 6px 8px; border: 1px solid #ddd; }
          pre { white-space: pre-wrap; font-family: monospace; }
          blockquote { border-left: 3px solid #ccc; padding-left: 14px; margin: 10px 0; color: #666; }
        </style>
      </head>
      <body>
        <h2 style="margin-bottom: 8px;">${email.subject || '(Sem assunto)'}</h2>
        <p style="color: #666; margin-bottom: 16px; font-size: 12px;">
          <strong>De:</strong> ${email.sender || ''}<br>
          <strong>Para:</strong> ${email.recipients?.join(', ') || ''}<br>
          <strong>Data:</strong> ${email.date_ts ? new Date(email.date_ts * 1000).toLocaleString('pt-BR') : ''}
        </p>
        <hr style="margin-bottom: 16px;">
        ${isHtml ? bodyContent : '<pre>' + bodyContent + '</pre>'}
      </body>
      </html>
    `);
    doc.close();

    iframe.onload = () => {
      iframe.contentWindow?.print();
      setTimeout(() => document.body.removeChild(iframe), 1000);
    };
  };

  useEffect(() => {
    closeViewer();
  }, [selectedEmailId]);

  if (isLoadingDetail) {
    return (
      <section className="h-full w-full flex flex-col bg-app-panel">
        <div className="p-6 space-y-3">
          <div className="skeleton h-5 w-3/4" />
          <div className="skeleton h-3 w-48" />
          <div className="skeleton h-3 w-56" />
          <div className="skeleton h-3 w-32" />
        </div>
        <div className="flex-1 p-6">
          <div className="skeleton h-4 w-full mb-2" />
          <div className="skeleton h-4 w-full mb-2" />
          <div className="skeleton h-4 w-5/6 mb-2" />
          <div className="skeleton h-4 w-3/4" />
        </div>
      </section>
    );
  }

  if (!emailDetail) {
    return (
      <section className="h-full w-full flex flex-col bg-app-panel">
        <div className="flex-1 flex flex-col items-center justify-center text-app-ink-500 px-8">
          <p className="text-[14px] font-medium text-app-ink-300 mb-1">Nenhuma mensagem selecionada</p>
          <p className="text-[12px] text-app-ink-500 text-center">
            Escolha um e-mail na lista ao lado ou use <kbd className="kbd">J</kbd> / <kbd className="kbd">K</kbd> para navegar.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="h-full w-full flex flex-col bg-app-panel overflow-hidden">
      <EmailHeader
        onExportPdf={exportSelectedPdf}
        onExportZip={handleExportZip}
        onPrint={handlePrint}
        onToggleMeta={() => setShowMeta((v) => !v)}
        readingMode={readingMode}
        setReadingMode={setReadingMode}
        showMeta={showMeta}
        isZipping={isZipping}
        hasAttachments={(emailDetail?.attachments?.length ?? 0) > 0}
      />
      <EmailMetaDrawer isOpen={showMeta} />
      <AttachmentBar onPreview={(att, list) => openViewer(att, list)} />
      <EmailBody />
      <AttachmentViewerModal />
    </section>
  );
}
