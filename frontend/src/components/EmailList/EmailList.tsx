// components/EmailList/EmailList.tsx
// Virtualized email list with date-grouped rows, batch actions, and multi-select

import React, { useRef, useCallback, useEffect } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Paperclip, FunnelSimple, SortAscending, Envelope, ArrowUUpLeft } from '@phosphor-icons/react';
import { useEmailStore } from '../../store/emailStore';
import { format, isToday, isYesterday, isThisYear } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import TagBadge from '../TagBadge';

// ─── Date helpers ──────────────────────────────────────────────────────────────

function formatEmailDate(ts: number): string {
  const date = new Date(ts * 1000);
  if (isToday(date)) return format(date, 'HH:mm');
  if (isYesterday(date)) return 'Ontem';
  if (isThisYear(date)) return format(date, 'dd MMM', { locale: ptBR });
  return format(date, 'dd/MM/yy');
}

function getDateGroup(ts: number): string {
  const date = new Date(ts * 1000);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - date.getTime()) / 86400000);
  if (isToday(date)) return 'Hoje';
  if (isYesterday(date)) return 'Ontem';
  if (diffDays < 7) return 'Esta semana';
  if (diffDays < 30) return 'Este mês';
  if (date.getFullYear() === now.getFullYear())
    return format(date, 'MMMM yyyy', { locale: ptBR });
  return format(date, 'yyyy', { locale: ptBR });
}

// ─── Flat list builder ─────────────────────────────────────────────────────────

type ListItem = { kind: 'separator'; label: string } | { kind: 'email'; index: number };

function buildListItems(emails: { date_ts: number }[]): ListItem[] {
  const items: ListItem[] = [];
  let lastGroup = '';
  emails.forEach((email, index) => {
    const group = getDateGroup(email.date_ts);
    if (group !== lastGroup) {
      items.push({ kind: 'separator', label: group });
      lastGroup = group;
    }
    items.push({ kind: 'email', index });
  });
  return items;
}

// ─── Date separator row ────────────────────────────────────────────────────────

function DateSeparator({ label }: { label: string }) {
  return (
    <div className="px-4 py-1.5 border-b border-app-line bg-app-panel">
      <span className="font-mono text-[11px] font-bold tracking-wider text-app-ink-500 uppercase">
        {label}
      </span>
    </div>
  );
}

// ─── Email row ────────────────────────────────────────────────────────────────

function EmailRow({
  index,
  lastCheckedIdRef,
}: {
  index: number;
  lastCheckedIdRef: React.MutableRefObject<string | null>;
}) {
  const email = useEmailStore((s) => s.emails[index]);
  const selectedEmailId = useEmailStore((s) => s.selectedEmailId);
  const selectedEmailIds = useEmailStore((s) => s.selectedEmailIds);
  const selectEmail = useEmailStore((s) => s.selectEmail);
  const toggleSelectEmail = useEmailStore((s) => s.toggleSelectEmail);
  const selectRangeEmails = useEmailStore((s) => s.selectRangeEmails);
  const viewMode = useEmailStore((s) => s.viewMode);
  const restoreEmail = useEmailStore((s) => s.restoreEmail);
  const setMobilePanelView = useEmailStore((s) => s.setMobilePanelView);

  if (!email) return null;

  const isActive = selectedEmailId === email.id;
  const isChecked = selectedEmailIds.has(email.id);
  const isUnread = !email.is_read;

  const handleCheckboxClick = (e: React.MouseEvent<HTMLInputElement>) => {
    e.stopPropagation();
    if (e.shiftKey && lastCheckedIdRef.current && lastCheckedIdRef.current !== email.id) {
      selectRangeEmails(lastCheckedIdRef.current, email.id);
    } else {
      toggleSelectEmail(email.id);
    }
    lastCheckedIdRef.current = email.id;
  };

  return (
    <article
      id={`email-row-${email.id}`}
      onClick={() => { selectEmail(email.id); setMobilePanelView('viewer'); }}
      className={[
        'p-4 border-b border-app-line cursor-pointer transition-colors relative group',
        'hover:bg-app-card/50',
        isActive
          ? 'border-l-[3px] border-l-app-accent bg-app-card/30'
          : 'border-l-[3px] border-l-transparent',
      ].join(' ')}
    >
      <div className="flex items-start gap-3 mb-1.5">
        <input
          type="checkbox"
          checked={isChecked}
          onChange={() => { }}
          onClick={handleCheckboxClick}
          className="mt-[3px] w-3.5 h-3.5 rounded border-app-line bg-app-card text-app-accent focus-visible:ring-2 focus-visible:ring-app-accent/50 shrink-0"
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline justify-between gap-2 mb-0.5">
            <h4 className={`text-[14px] leading-snug truncate ${isUnread ? 'font-bold text-app-ink-text' : 'font-medium text-app-ink-300'}`}>
              {email.sender || '(Sem remetente)'}
            </h4>
            <span className="font-mono text-[11px] tabular-nums text-app-ink-500 whitespace-nowrap shrink-0">
              {formatEmailDate(email.date_ts)}
            </span>
          </div>
          <h5 className={`text-[13px] leading-snug truncate ${isUnread ? 'font-semibold text-app-ink-300' : 'font-normal text-app-ink-400'}`}>
            {email.subject || '(Sem assunto)'}
          </h5>
        </div>
      </div>

      <p className="text-[12px] text-app-ink-500 line-clamp-1 leading-relaxed mb-2 pl-6">
        {email.body_preview || ''}
      </p>

      <div className="flex items-center justify-between pl-6">
        <div className="flex items-center gap-1">
          {email.tags && email.tags.slice(0, 3).map((tag) => (
            <TagBadge key={tag.id} tag={tag} />
          ))}
          {email.tags && email.tags.length > 3 && (
            <span className="text-[11px] font-bold text-app-ink-500 bg-app-card border border-app-line px-1.5 py-0.5 rounded">
              +{email.tags.length - 3}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isUnread && <span className="w-1.5 h-1.5 rounded-full bg-app-accent shrink-0" aria-label="Não lido" />}
          {email.has_attach && <Paperclip size={12} className="text-app-ink-500" />}
          {(viewMode === 'archived' || viewMode === 'trash') && (
            <button
              onClick={(e) => { e.stopPropagation(); restoreEmail(email.id); }}
              className="p-1 rounded hover:bg-app-card text-app-ink-500 hover:text-app-accent transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50"
              title="Restaurar"
            >
              <ArrowUUpLeft size={12} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

// ─── Main list ────────────────────────────────────────────────────────────────

export default function EmailList() {
  const emails = useEmailStore((s) => s.emails);
  const isLoadingEmails = useEmailStore((s) => s.isLoadingEmails);
  const nextCursor = useEmailStore((s) => s.nextCursor);
  const loadEmails = useEmailStore((s) => s.loadEmails);
  const setSearchQuery = useEmailStore((s) => s.setSearchQuery);
  const selectedEmailIds = useEmailStore((s) => s.selectedEmailIds);
  const selectAllEmails = useEmailStore((s) => s.selectAllEmails);
  const clearSelection = useEmailStore((s) => s.clearSelection);
  const activeFilter = useEmailStore((s) => s.activeFilter);
  const setActiveFilter = useEmailStore((s) => s.setActiveFilter);
  const exportSelectedPdf = useEmailStore((s) => s.exportSelectedPdf);

  const parentRef = useRef<HTMLDivElement>(null);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCheckedIdRef = useRef<string | null>(null);

  const listItems = buildListItems(emails);

  const virtualizer = useVirtualizer({
    count: listItems.length,
    getScrollElement: () => parentRef.current,
    estimateSize: (i) => (listItems[i]?.kind === 'separator' ? 32 : 112),
    overscan: 10,
  });

  const handleScroll = useCallback(() => {
    const el = parentRef.current;
    if (!el || isLoadingEmails || !nextCursor) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 200) loadEmails(true);
  }, [isLoadingEmails, nextCursor, loadEmails]);

  useEffect(() => {
    const el = parentRef.current;
    if (!el) return;
    el.addEventListener('scroll', handleScroll, { passive: true });
    return () => el.removeEventListener('scroll', handleScroll);
  }, [handleScroll]);

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => loadEmails(), 400);
  };

  const hasSelection = selectedEmailIds.size > 0;

  const filters = [
    { key: 'all' as const, label: 'Todos' },
    { key: 'unread' as const, label: 'Não lidos' },
    { key: 'attachments' as const, label: 'Anexos' },
    { key: 'tagged' as const, label: 'Com tag' },
  ];

  return (
    <section className="w-full h-full border-r border-app-line flex flex-col bg-app-bg">

      {/* ── Toolbar ── */}
      <div className="border-b border-app-line">
        <div className="px-4 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={selectedEmailIds.size > 0 && selectedEmailIds.size === emails.length}
              onChange={() => selectedEmailIds.size > 0 ? clearSelection() : selectAllEmails()}
              className="w-3.5 h-3.5 rounded-sm border-app-line bg-app-card text-app-accent focus-visible:ring-2 focus-visible:ring-app-accent/50"
            />
            <span className="text-[12px] font-medium text-app-ink-500">
              {hasSelection ? `${selectedEmailIds.size} selecionados` : 'Selecionar todos'}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              className="p-1.5 rounded-sm hover:bg-app-hover text-app-ink-500 hover:text-app-ink-text transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50"
              title="Filtros avançados"
            >
              <FunnelSimple size={15} />
            </button>
            <button
              className="p-1.5 rounded-sm hover:bg-app-hover text-app-ink-500 hover:text-app-ink-text transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50"
              title="Ordenar"
            >
              <SortAscending size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Folder header + segmented control + tabs */}
        <div className="px-4 pt-2.5 border-y border-app-line/60">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-app-ink-500">
                {(useEmailStore.getState().activeMailbox?.name ?? 'Kaixa')}
              </span>
              <span className="text-[10px] text-app-ink-400">
                {(useEmailStore.getState().folders?.length ?? 0) > 0 ? `${useEmailStore.getState().folders.length} pastas` : 'Nenhuma pasta'}
              </span>
            </div>

            {/* Segmented control: Conversas / Não lidas */}
            <div className="flex border border-app-line/60 rounded-md overflow-hidden">
              <button
                onClick={() => setActiveFilter('all')}
                className={[
                  'flex-1 py-1.5 text-[11px] font-medium transition-colors',
                  activeFilter === 'all'
                    ? 'border-b-2 border-app-accent text-app-ink-text'
                    : 'border-b-transparent text-app-ink-400 hover:text-app-ink-500'
                ].join(' ')}
                aria-label="Conversas"
              >
                Conversas
              </button>
              <button
                onClick={() => setActiveFilter('unread')}
                className={[
                  'flex-1 py-1.5 text-[11px] font-medium transition-colors',
                  activeFilter === 'unread'
                    ? 'border-b-2 border-app-accent text-app-ink-text'
                    : 'border-b-transparent text-app-ink-400 hover:text-app-ink-500'
                ].join(' ')}
                aria-label="Não lidas"
              >
                Não lidas
              </button>
            </div>
          </div>

          {/* Tabs: Todas / Não lidas / Anexos */}
          <div className="flex px-4 gap-4 border-t border-app-line/60 overflow-x-auto no-scrollbar">
            {filters.map((f) => (
              <button
                key={f.key}
                onClick={() => setActiveFilter(f.key)}
                className={[
                  'whitespace-nowrap py-2 text-[11px] font-medium border-b-2 transition-colors',
                  'focus-visible:outline-none focus-visible:text-app-accent',
                  activeFilter === f.key
                    ? 'border-app-accent text-app-ink-text font-semibold'
                    : 'border-transparent text-app-ink-500 hover:text-app-ink-300',
                ].join(' ')}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Load more button */}
        {nextCursor && !isLoadingEmails && (
          <button
            onClick={() => loadEmails()}
            className="px-4 py-2 text-[11px] font-medium text-app-ink-500 hover:text-app-ink-text hover:bg-app-bg border border-app-line rounded-md transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50 mb-3"
            title="Carregar mais mensagens"
          >
            Carregar mais mensagens
          </button>
        )}

      {/* ── Batch action bar ── */}
      {hasSelection && (
        <div className="flex items-center gap-2 px-4 py-2 bg-app-accent/5 border-b border-app-accent/20 shrink-0">
          <span className="font-mono text-[11px] font-bold text-app-accent tabular-nums mr-auto">
            {selectedEmailIds.size} selecionados
          </span>
          <button
            onClick={() => exportSelectedPdf()}
            className="px-2.5 py-1 rounded text-[11px] font-bold bg-app-accent text-app-bg hover:bg-app-accent/90 transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50"
          >
            Exportar PDF
          </button>
          <button
            onClick={() => {
              emails.forEach((e) => {
                if (selectedEmailIds.has(e.id))
                  useEmailStore.getState().markEmailRead(e.id, true);
              });
              clearSelection();
            }}
            className="px-2.5 py-1 rounded text-[11px] font-bold bg-app-card border border-app-line text-app-ink-400 hover:text-app-ink-text hover:bg-app-hover transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50"
          >
            Marcar lidos
          </button>
          <button
            onClick={() => clearSelection()}
            className="text-[16px] leading-none text-app-ink-500 hover:text-app-ink-text px-1.5 py-0.5 rounded hover:bg-app-hover transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50"
            aria-label="Cancelar seleção"
          >
            ×
          </button>
        </div>
      )}

      {/* ── Virtualized list ── */}
      <div ref={parentRef} className="flex-1 overflow-y-auto">
        {emails.length > 0 ? (
          <div style={{ height: `${virtualizer.getTotalSize()}px`, position: 'relative' }}>
            {virtualizer.getVirtualItems().map((virtualRow) => {
              const item = listItems[virtualRow.index];
              return (
                <div
                  key={virtualRow.key}
                  data-index={virtualRow.index}
                  ref={virtualizer.measureElement}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                >
                  {item.kind === 'separator'
                    ? <DateSeparator label={item.label} />
                    : <EmailRow index={item.index} lastCheckedIdRef={lastCheckedIdRef} />}
                </div>
              );
            })}
          </div>
        ) : isLoadingEmails ? (
          <div className="p-4 space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="p-4 border-b border-app-line">
                <div className="flex items-start gap-3 mb-2">
                  <div className="skeleton w-3.5 h-3.5 rounded mt-0.5" />
                  <div className="flex-1 space-y-2">
                    <div className="flex justify-between">
                      <div className="skeleton h-3.5 w-32" />
                      <div className="skeleton h-3 w-10" />
                    </div>
                    <div className="skeleton h-3 w-48" />
                  </div>
                </div>
                <div className="skeleton h-2.5 w-full ml-6" />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-app-ink-500 px-8">
            <Envelope size={24} className="text-app-ink-500 mb-3 opacity-60" />
            <p className="text-[13px] font-semibold text-app-ink-text mb-1">Nenhum e-mail encontrado</p>
            <p className="text-[12px] text-app-ink-500 text-center mb-3 leading-relaxed max-w-[220px]">
              {activeFilter !== 'all'
                ? 'Nenhum resultado para este filtro.'
                : 'Selecione uma pasta ou importe uma mailbox.'}
            </p>
            {activeFilter !== 'all' && (
              <button
                onClick={() => setActiveFilter('all')}
                className="px-3 py-1 rounded-sm bg-app-card border border-app-line text-app-ink-text text-[12px] font-medium hover:bg-app-hover transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/50"
              >
                Ver todos
              </button>
            )}
          </div>
        )}

        {isLoadingEmails && emails.length > 0 && (
          <div className="flex justify-center py-3">
            <div className="w-4 h-4 border-2 border-app-accent border-t-transparent rounded-full animate-spin" />
          </div>
        )}
      </div>
    </section>
  );
}
