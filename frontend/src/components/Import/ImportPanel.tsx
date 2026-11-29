import React, { useRef } from 'react';
import {
  DownloadSimple, ClockCounterClockwise, Pause, Warning, X,
  ArrowLeft, CheckCircle, Spinner, WarningCircle, FileArchive
} from '@phosphor-icons/react';
import { useEmailStore } from '../../store/emailStore';
import { useJobProgress } from '../../hooks/useJobProgress';

function formatBytes(bytes: number): string {
  if (!bytes) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let v = bytes;
  let u = 0;
  while (v >= 1024 && u < units.length - 1) { v /= 1024; u += 1; }
  const d = v >= 100 || u === 0 ? 0 : 1;
  return `${v.toFixed(d).replace('.', ',')} ${units[u]}`;
}

const STATUS_LABEL: Record<string, string> = {
  ready: 'Concluído',
  parsing: 'Em indexação',
  scanning: 'Analisando',
  uploading: 'Enviando',
  error: 'Erro',
  cancelled: 'Cancelado',
  needs_format: 'Formato necessário',
};

function StatusDot({ status }: { status: string }) {
  const cls = status === 'ready' ? 'bg-app-emerald'
    : ['parsing', 'scanning', 'uploading', 'needs_format'].includes(status) ? 'bg-app-amber'
    : ['error', 'cancelled'].includes(status) ? 'bg-app-coral'
    : 'bg-app-ink-500';
  return <span className={`inline-block w-1.5 h-1.5 rounded-full ${cls}`} aria-hidden="true" />;
}

export default function ImportPanel() {
  const mailboxes = useEmailStore((s) => s.mailboxes);
  const activeJobId = useEmailStore((s) => s.activeJobId);
  const jobProgress = useEmailStore((s) => s.jobProgress);
  const uploadMailbox = useEmailStore((s) => s.uploadMailbox);
  const loadMailboxes = useEmailStore((s) => s.loadMailboxes);
  const setActiveMailbox = useEmailStore((s) => s.setActiveMailbox);
  const setMainView = useEmailStore((s) => s.setMainView);
  const setShowImportModal = useEmailStore((s) => s.setShowImportModal);
  const detectedFormat = useEmailStore((s) => s.detectedFormat);
  const needsFormatSelection = useEmailStore((s) => s.needsFormatSelection);
  const selectFormatAndStartParsing = useEmailStore((s) => s.selectFormatAndStartParsing);
  const setNeedsFormatSelection = useEmailStore((s) => s.setNeedsFormatSelection);
  const parseErrors = useEmailStore((s) => s.parseErrors);
  const setShowErrorsModal = useEmailStore((s) => s.setShowErrorsModal);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = React.useState('');
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  useJobProgress(activeJobId);

  const activeMailbox = mailboxes.find((m) => m.id === jobProgress?.mailbox_id) || mailboxes[0];
  const isProcessing = !!activeJobId && !!jobProgress && !['ready', 'error', 'cancelled'].includes(jobProgress.status);
  const isDone = jobProgress?.status === 'ready';
  const isError = jobProgress?.status === 'error';
  const progress = Math.max(0, Math.min(100, jobProgress?.progress || 0));
  const total = jobProgress?.total || 0;
  const indexed = jobProgress?.indexed || 0;

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError('');
    setIsSubmitting(true);
    try {
      await uploadMailbox(files);
    } catch (err: any) {
      setError(err?.message || 'Erro ao enviar arquivo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDone = async () => {
    await loadMailboxes();
    const mbs = useEmailStore.getState().mailboxes;
    if (mbs.length > 0) await setActiveMailbox(mbs[0].id);
    setMainView('mail');
  };

  const formatColor = (fmt: string) => {
    const map: Record<string, string> = {
      pst: 'text-app-accent bg-app-accent/10 border-app-accent/20',
      ost: 'text-app-accent bg-app-accent/10 border-app-accent/20',
      mbox: 'text-app-emerald bg-app-emerald/10 border-app-emerald/20',
      eml: 'text-app-amber bg-app-amber/10 border-app-amber/20',
      msg: 'text-app-ink-500 bg-app-panel border-app-line',
    };
    return map[fmt] || 'text-app-ink-500 bg-app-panel border-app-line';
  };

  const recent = [...mailboxes].slice(0, 5);

  return (
    <div className="flex-1 min-h-0 overflow-auto bg-app-bg">
      <div className="max-w-[1100px] mx-auto px-6 py-6 pb-12">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <button
                onClick={() => setMainView('mail')}
                className="btn btn-ghost px-1.5 -ml-1.5"
                aria-label="Voltar para mensagens"
                title="Voltar para mensagens"
              >
                <ArrowLeft size={15} />
              </button>
              <h1 className="text-[22px] font-semibold tracking-tight text-app-ink-text">Importar e indexar</h1>
            </div>
            <p className="text-[12.5px] text-app-ink-500 ml-7">
              PST, OST, MBOX, EML e MSG. O arquivo é processado localmente no servidor.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button className="btn btn-ghost" onClick={() => { void loadMailboxes(); }} title="Atualizar lista">
              <ClockCounterClockwise size={14} /> Histórico
            </button>
            <button className="btn btn-primary" onClick={() => fileInputRef.current?.click()}>
              <DownloadSimple size={14} /> Escolher arquivo
            </button>
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={(e) => { void handleFiles(e.target.files); e.target.value = ''; }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] gap-5 items-start">
          <div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-7 px-5 grid place-items-center gap-1.5 text-center border border-dashed border-app-line-2 bg-app-bg rounded-sm text-app-ink-400 hover:border-app-accent hover:bg-app-accent/5 transition-colors"
            >
              <span className="w-[34px] h-[40px] border border-app-line-2 bg-app-panel grid place-items-center text-app-ink-400 mb-1">
                <DownloadSimple size={16} />
              </span>
              <strong className="text-[13px] font-semibold text-app-ink-text">Arraste um arquivo ou selecione no computador</strong>
              <small className="text-[11.5px] text-app-ink-500">PST, OST, MBOX, EML, MSG</small>
              <span className="font-mono text-[10.5px] text-app-ink-500 mt-1">o arquivo permanece no servidor local</span>
            </button>

            {(activeJobId || needsFormatSelection) && (
              <div className="mt-4 bg-app-bg border border-app-line rounded-sm">
                <div className="px-3.5 py-2.5 border-b border-app-line bg-app-panel flex items-center gap-2.5">
                  <span className="w-[26px] h-[30px] grid place-items-center border border-app-line bg-app-bg font-mono text-[8.5px] text-app-ink-400 rounded-[1px]">
                    {(detectedFormat || activeMailbox?.file_format || 'FILE').slice(0, 4).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-semibold text-app-ink-text truncate">
                      {activeMailbox?.name || 'Importação'}
                    </div>
                    <div className="font-mono text-[10.5px] text-app-ink-500">
                      {formatBytes(activeMailbox?.file_size || 0)}{detectedFormat ? ` · ${detectedFormat.toUpperCase()}` : ''}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 h-5 px-1.5 border border-app-line bg-app-bg text-[10.5px] text-app-ink-400 rounded-[1px]">
                    <StatusDot status={jobProgress?.status || 'scanning'} />
                    {STATUS_LABEL[jobProgress?.status || 'scanning'] || 'Processando'}
                  </span>
                </div>

                <div className="p-3.5">
                  {needsFormatSelection ? (
                    <div className="py-2">
                      <p className="text-[13px] text-app-ink-text font-medium mb-1">Formato não reconhecido</p>
                      <p className="text-[11.5px] text-app-ink-500 mb-3">Selecione o formato para iniciar a indexação:</p>
                      <div className="flex flex-wrap gap-2 mb-3">
                        {['pst', 'ost', 'mbox', 'eml', 'msg'].map((fmt) => (
                          <button
                            key={fmt}
                            onClick={() => void selectFormatAndStartParsing(fmt)}
                            className={`px-3 py-1.5 rounded-sm border text-[11px] font-semibold uppercase ${formatColor(fmt)}`}
                          >
                            {fmt}
                          </button>
                        ))}
                      </div>
                      <button className="btn btn-ghost text-[11px]" onClick={() => { setNeedsFormatSelection(false); setMainView('mail'); }}>Cancelar</button>
                    </div>
                  ) : (
                    <>
                      <div className="h-[34px] grid grid-cols-[repeat(18,minmax(0,1fr))] gap-[3px]" aria-hidden="true">
                        {Array.from({ length: 18 }).map((_, i) => {
                          const filled = (progress / 100) * 18;
                          const done = i < Math.floor(filled);
                          const current = !done && i < filled;
                          return (
                            <span
                              key={i}
                              className={`rounded-[1px] relative overflow-hidden ${done ? 'bg-app-accent' : 'bg-app-hover'}`}
                            >
                              {current && <span className="absolute inset-y-0 left-0 bg-app-accent" style={{ width: `${(filled - i) * 100}%` }} />}
                            </span>
                          );
                        })}
                      </div>
                      <div className="flex justify-between gap-2 mt-1.5 font-mono text-[10.5px] text-app-ink-500">
                        <span>{progress.toFixed(0)}% indexado</span>
                        <span>{indexed.toLocaleString('pt-BR')}{total ? ` de ${total.toLocaleString('pt-BR')}` : ''} mensagens</span>
                      </div>

                      <dl className="grid grid-cols-2 sm:grid-cols-4 mt-4 border-t border-app-line">
                        <div className="pt-2.5 pr-3">
                          <dt className="text-[10.5px] text-app-ink-500 mb-0.5">Situação</dt>
                          <dd className="text-[13px] font-medium text-app-ink-text">{STATUS_LABEL[jobProgress?.status || ''] || '—'}</dd>
                        </div>
                        <div className="pt-2.5 px-3 border-l border-app-line">
                          <dt className="text-[10.5px] text-app-ink-500 mb-0.5">Progresso</dt>
                          <dd className="font-mono text-[15px] font-medium text-app-ink-text">{progress.toFixed(0)}<small className="font-sans text-[10.5px] font-normal text-app-ink-500 ml-0.5">%</small></dd>
                        </div>
                        <div className="pt-2.5 px-3 sm:border-l border-app-line">
                          <dt className="text-[10.5px] text-app-ink-500 mb-0.5">Mensagens</dt>
                          <dd className="font-mono text-[15px] font-medium text-app-ink-text">{indexed.toLocaleString('pt-BR')}</dd>
                        </div>
                        <div className="pt-2.5 pl-3 border-l border-app-line">
                          <dt className="text-[10.5px] text-app-ink-500 mb-0.5">Erros</dt>
                          <dd className="font-mono text-[15px] font-medium text-app-ink-text">{jobProgress?.errors_count ?? 0}</dd>
                        </div>
                      </dl>

                      <div className="flex items-center gap-2 mt-3.5 pt-3 border-t border-app-line">
                        {isProcessing && (
                          <span className="btn btn-ghost pointer-events-none">
                            <Spinner size={14} className="animate-spin" /> Processando
                          </span>
                        )}
                        {isDone && (
                          <button className="btn btn-primary" onClick={() => void handleDone()}>
                            <CheckCircle size={14} weight="fill" /> Abrir mensagens
                          </button>
                        )}
                        {isError && (
                          <span className="text-[12px] text-app-coral flex items-center gap-1.5">
                            <WarningCircle size={14} weight="fill" /> {jobProgress?.error || 'Erro ao processar'}
                          </span>
                        )}
                        <span className="flex-1" />
                        <button className="btn btn-ghost" onClick={() => setShowImportModal(false)}>Fechar</button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {error && (
              <div className="mt-3 px-3 py-2 border border-app-coral/20 bg-app-coral/10 text-app-coral text-[12px] rounded-sm">{error}</div>
            )}

            <div className="mt-4 bg-app-bg border border-app-line rounded-sm">
              <div className="px-3.5 py-2.5 border-b border-app-line bg-app-panel flex items-center justify-between">
                <span className="text-[12.5px] font-semibold text-app-ink-text">Importações recentes</span>
                <button className="text-[11.5px] text-app-accent hover:underline" onClick={() => void loadMailboxes()}>Atualizar</button>
              </div>
              <table className="w-full border-collapse">
                <thead>
                  <tr className="text-left text-[10.5px] font-semibold text-app-ink-500 bg-app-panel">
                    <th className="px-3.5 py-1.5 border-b border-app-line font-semibold">Arquivo</th>
                    <th className="px-3.5 py-1.5 border-b border-app-line font-semibold">Situação</th>
                    <th className="px-3.5 py-1.5 border-b border-app-line font-semibold text-right">Mensagens</th>
                    <th className="px-3.5 py-1.5 border-b border-app-line font-semibold text-right">Tamanho</th>
                    <th className="px-3.5 py-1.5 border-b border-app-line"></th>
                  </tr>
                </thead>
                <tbody>
                  {recent.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3.5 py-6 text-center text-[12px] text-app-ink-500">Nenhuma importação ainda.</td>
                    </tr>
                  ) : recent.map((mb) => (
                    <tr key={mb.id} className="text-[12px] text-app-ink-400">
                      <td className="px-3.5 py-2 border-b border-app-line text-app-ink-text font-medium">
                        <span className="flex items-center gap-2">
                          <span className="font-mono text-[9px] text-app-ink-500 uppercase">{mb.file_format}</span>
                          <span className="truncate">{mb.name}</span>
                        </span>
                      </td>
                      <td className="px-3.5 py-2 border-b border-app-line">
                        <span className="inline-flex items-center gap-1.5">
                          <StatusDot status={mb.status || ''} /> {STATUS_LABEL[mb.status || ''] || mb.status || '—'}
                        </span>
                      </td>
                      <td className="px-3.5 py-2 border-b border-app-line text-right font-mono text-[11px]">{(mb.email_count || 0).toLocaleString('pt-BR')}</td>
                      <td className="px-3.5 py-2 border-b border-app-line text-right font-mono text-[11px]">{formatBytes(mb.file_size || 0)}</td>
                      <td className="px-3.5 py-2 border-b border-app-line text-right">
                        <button className="btn btn-ghost text-[11px] h-6 px-2" onClick={() => { void setActiveMailbox(mb.id).then(() => setMainView('mail')); }}>Abrir</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <aside aria-label="Detalhes da importação" className="space-y-4">
            <div className="bg-app-panel border border-app-line rounded-sm">
              <div className="px-3.5 py-2.5 border-b border-app-line flex items-center">
                <span className="text-[12.5px] font-semibold text-app-ink-text">Ficha da fonte</span>
              </div>
              <div className="px-3.5 py-3">
                <dl className="grid gap-1.5">
                  {[
                    ['Formato', (activeMailbox?.file_format || '—').toUpperCase()],
                    ['Tamanho', formatBytes(activeMailbox?.file_size || 0)],
                    ['Mensagens', (activeMailbox?.email_count || 0).toLocaleString('pt-BR')],
                    ['Situação', STATUS_LABEL[activeMailbox?.status || ''] || activeMailbox?.status || '—'],
                  ].map(([k, v]) => (
                    <div key={String(k)} className="flex items-baseline justify-between gap-3 text-[11.5px]">
                      <dt className="text-app-ink-500">{k}</dt>
                      <dd className="font-mono text-[11px] text-app-ink-text text-right">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            <div className="bg-app-panel border border-app-line rounded-sm">
              <div className="px-3.5 py-2.5 border-b border-app-line flex items-center gap-2">
                <span className="text-[12.5px] font-semibold text-app-ink-text">Erros de leitura</span>
                {parseErrors.length > 0 && <span className="ml-auto text-[10.5px] px-1.5 border border-app-line bg-app-bg rounded-[1px] text-app-ink-500">{parseErrors.length}</span>}
              </div>
              <div className="px-3.5 py-3">
                {parseErrors.length === 0 ? (
                  <p className="text-[11.5px] text-app-ink-500">Nenhum erro registrado para a fonte ativa.</p>
                ) : (
                  <>
                    <div className="space-y-0">
                      {parseErrors.slice(0, 3).map((e: any, i: number) => (
                        <div key={i} className="flex items-baseline gap-2 py-1.5 border-t first:border-t-0 border-app-line text-[11.5px] text-app-ink-400">
                          <Warning size={13} className="text-app-amber shrink-0 mt-0.5" />
                          <span className="flex-1 min-w-0 truncate">{e.error || e.message || 'Erro de leitura'}</span>
                        </div>
                      ))}
                    </div>
                    <button className="mt-2 text-[11.5px] text-app-accent hover:underline" onClick={() => setShowErrorsModal(true)}>Abrir relatório completo</button>
                  </>
                )}
                <p className="mt-3 pl-2.5 border-l-2 border-app-line-2 text-[11.5px] text-app-ink-500">
                  Mensagens com erro são registradas; a indexação segue quando possível.
                </p>
              </div>
            </div>

            <p className="pl-2.5 border-l-2 border-app-line-2 text-[11.5px] text-app-ink-500">
              A indexação continua em segundo plano. Você pode voltar às mensagens sem esperar o fim.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
