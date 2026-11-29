// components/Toolbar/MailboxImportModal.tsx
// Modal for opening mailboxes: local path, file upload, and import progress

import React, { useState, useRef, useEffect } from 'react';
import {
  X, FolderOpen, Upload, Cloud, Spinner, CheckCircle,
  WarningCircle, FileArchive, HardDrive
} from '@phosphor-icons/react';
import { useEmailStore } from '../../store/emailStore';
import { useJobProgress } from '../../hooks/useJobProgress';

const FORMAT_COLORS: Record<string, string> = {
  pst: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  ost: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  mbox: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  eml: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  msg: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
  directory: 'text-app-ink-500 bg-app-card border-app-line',
};

function getFormatColor(format: string): string {
  return FORMAT_COLORS[format] || 'text-app-ink-500 bg-app-card border-app-line';
}

export default function MailboxImportModal() {
  const showImportModal = useEmailStore((s) => s.showImportModal);
  const setShowImportModal = useEmailStore((s) => s.setShowImportModal);
  const openMailboxByPath = useEmailStore((s) => s.openMailboxByPath);
  const uploadMailbox = useEmailStore((s) => s.uploadMailbox);
  const activeJobId = useEmailStore((s) => s.activeJobId);
  const jobProgress = useEmailStore((s) => s.jobProgress);
  const setActiveMailbox = useEmailStore((s) => s.setActiveMailbox);
  const loadMailboxes = useEmailStore((s) => s.loadMailboxes);
  const detectedFormat = useEmailStore((s) => s.detectedFormat);
  const needsFormatSelection = useEmailStore((s) => s.needsFormatSelection);
  const selectFormatAndStartParsing = useEmailStore((s) => s.selectFormatAndStartParsing);
  const setNeedsFormatSelection = useEmailStore((s) => s.setNeedsFormatSelection);

  const [activeTab, setActiveTab] = useState<'upload' | 'cloud'>('upload');
  const [localPath, setLocalPath] = useState('');
  const [recentPaths, setRecentPaths] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('recent_mailboxes') || '[]');
    } catch {
      return [];
    }
  });
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  // Listen to SSE progress
  useJobProgress(activeJobId);

  if (!showImportModal) return null;

  const handleOpenLocal = async (pathOverride?: string) => {
    const pathToOpen = pathOverride || localPath.trim();
    if (!pathToOpen) return;
    setError('');
    setIsSubmitting(true);
    try {
      await openMailboxByPath(pathToOpen);
      setRecentPaths(prev => {
        const updated = [pathToOpen, ...prev.filter(p => p !== pathToOpen)].slice(0, 5);
        localStorage.setItem('recent_mailboxes', JSON.stringify(updated));
        return updated;
      });
      setSuccessMsg('Arquivo aberto com sucesso!');
      setTimeout(() => {
        handleDone();
      }, 1500);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setError('');
    setIsSubmitting(true);
    setUploadProgress(0);
    try {
      await uploadMailbox(files, (progressEvent: any) => {
        if (progressEvent.total) {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setUploadProgress(percentCompleted);
        }
      });
      setSuccessMsg('Upload concluído com sucesso!');
      // Close modal and return to main view after brief success feedback
      setTimeout(() => {
        handleDone();
      }, 1500);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
      setUploadProgress(0);
      if (e.target) e.target.value = '';
    }
  };

  const handleDone = async () => {
    await loadMailboxes();
    const mbs = useEmailStore.getState().mailboxes;
    if (mbs.length > 0) {
      await setActiveMailbox(mbs[0].id);
    }
    setShowImportModal(false);
  };

  useEffect(() => {
    if (jobProgress?.status === 'ready') {
      const timeout = setTimeout(() => {
        handleDone();
      }, 3000);
      return () => clearTimeout(timeout);
    }
  }, [jobProgress?.status]);

  const isProcessing = activeJobId && jobProgress && !['ready', 'error', 'cancelled'].includes(jobProgress.status);
  const isDone = jobProgress?.status === 'ready';
  const isError = jobProgress?.status === 'error';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-app-card border border-app-line rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-app-line">
          <div className="flex items-center gap-2">
            <HardDrive size={16} className="text-app-accent" />
            <h2 className="text-sm font-bold text-app-ink-text">Abrir Mailbox</h2>
          </div>
          <button
            onClick={() => setShowImportModal(false)}
            className="p-1.5 rounded-lg hover:bg-app-hover transition-colors text-app-ink-500 hover:text-app-ink-text"
          >
            <X size={16} />
          </button>
        </div>

        {/* Tab selector */}
        {!isProcessing && !isDone && !isError && (
          <div className="flex border-b border-app-line">
            {[
              { key: 'upload' as const, icon: <Upload size={14} />, label: 'Upload' },
              { key: 'cloud' as const, icon: <Cloud size={14} />, label: 'Cloud ↗' },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-3 text-xs font-bold transition-all border-b-2 ${
                  activeTab === tab.key
                    ? 'border-app-accent text-app-accent bg-app-accent/5'
                    : 'border-transparent text-app-ink-500 hover:text-app-ink-400 hover:bg-app-hover'
                }`}
              >
                {tab.icon} {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* Content */}
        <div className="px-5 py-5">
          {/* Processing state */}
          {(isProcessing || isDone || isError) && !needsFormatSelection ? (
            <div className="text-center py-4 animate-fadeIn">
              {isProcessing && (
                <>
                  <Spinner size={32} className="mx-auto mb-3 text-app-accent animate-spin" />
                  <p className="text-sm text-app-ink-text font-medium mb-1">
                    {jobProgress?.status === 'parsing' ? 'Indexando emails...' : 'Analisando estrutura...'}
                  </p>
                  {detectedFormat && (
                    <div className="flex items-center justify-center gap-2 mb-2">
                      <span className="text-[11px] text-app-ink-500">Formato detectado:</span>
                      <span className={`text-[11px] font-semibold uppercase px-2 py-0.5 rounded border ${getFormatColor(detectedFormat)}`}>
                        {detectedFormat}
                      </span>
                    </div>
                  )}
                  <div className="progress-bar w-full max-w-xs mx-auto mb-2">
                    <div
                      className="progress-bar-fill"
                      style={{ width: `${Math.max(jobProgress?.progress || 0, 2)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-app-ink-500">
                    {jobProgress?.indexed?.toLocaleString()} / {jobProgress?.total?.toLocaleString() || '?'} emails indexados
                  </p>
                </>
              )}

              {isDone && (
                <>
                  <CheckCircle size={32} className="mx-auto mb-3 text-app-accent" weight="fill" />
                  <p className="text-sm text-app-ink-text font-medium mb-1">Mailbox pronto!</p>
                  <p className="text-[11px] text-app-ink-500 mb-4">
                    {jobProgress?.indexed?.toLocaleString()} emails indexados
                  </p>
                  <button onClick={handleDone} className="btn btn-primary">
                    Abrir mailbox
                  </button>
                </>
              )}

              {isError && (
                <>
                  <WarningCircle size={32} className="mx-auto mb-3 text-app-coral" weight="fill" />
                  <p className="text-sm text-app-coral font-medium mb-1">Erro ao processar</p>
                  <p className="text-[11px] text-app-ink-400 mb-4">{jobProgress?.error || 'Erro desconhecido'}</p>
                  <button onClick={() => setShowImportModal(false)} className="btn btn-ghost">
                    Fechar
                  </button>
                </>
              )}
            </div>
          ) : needsFormatSelection ? (
            /* Format selection modal */
            <div className="text-center py-4 animate-fadeIn">
              <WarningCircle size={32} className="mx-auto mb-3 text-app-amber" weight="fill" />
              <p className="text-sm text-app-ink-text font-medium mb-1">Formato não reconhecido</p>
              <p className="text-[11px] text-app-ink-400 mb-4">
                Selecione o formato do arquivo manualmente:
              </p>
              <div className="flex flex-wrap justify-center gap-2 mb-4">
                {['pst', 'ost', 'mbox', 'eml', 'msg'].map((fmt) => (
                  <button
                    key={fmt}
                    onClick={() => selectFormatAndStartParsing(fmt)}
                    className={`px-4 py-2 rounded-xl border text-xs font-bold transition-all hover:scale-105 ${getFormatColor(fmt)}`}
                  >
                    {fmt.toUpperCase()}
                  </button>
                ))}
              </div>
              <button 
                onClick={() => {
                  setNeedsFormatSelection(false);
                  setShowImportModal(false);
                }} 
                className="btn btn-ghost text-xs"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <>
              {/* Upload tab */}
              {activeTab === 'upload' && (
                <div className="space-y-3 animate-fadeIn">
                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <input
                    ref={folderInputRef}
                    type="file"
                    /* @ts-ignore - webkitdirectory is non-standard but supported by all modern browsers */
                    webkitdirectory="true"
                    directory="true"
                    multiple
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  {isSubmitting ? (
                    <div className="py-6 text-center animate-fadeIn">
                      <Spinner size={28} className="mx-auto mb-3 text-app-accent animate-spin" />
                      <p className="text-sm text-app-ink-text font-medium mb-2">Enviando arquivos...</p>
                      <div className="progress-bar w-full max-w-xs mx-auto mb-2">
                        <div
                          className="progress-bar-fill"
                          style={{ width: `${Math.max(uploadProgress, 2)}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-app-ink-500">{uploadProgress}% concluído</p>
                    </div>
                  ) : (
                    <div className="border-2 border-dashed border-app-line rounded-xl py-8 px-4 text-center transition-all">
                      <FileArchive size={28} className="mx-auto mb-2 text-app-ink-500" />
                      <p className="text-xs text-app-ink-400 font-medium mb-3">Selecione o que deseja enviar</p>
                      
                      <div className="flex items-center justify-center gap-3">
                        <button 
                          onClick={() => fileInputRef.current?.click()}
                          className="px-4 py-2 text-xs font-bold border border-app-line text-app-ink-400 hover:text-app-ink-text hover:border-app-accent/50 transition-all rounded-xl"
                        >
                          Arquivo (.pst, .mbox...)
                        </button>
                        <button 
                          onClick={() => folderInputRef.current?.click()}
                          className="px-4 py-2 text-xs font-bold border border-app-line text-app-ink-400 hover:text-app-ink-text hover:border-app-accent/50 transition-all rounded-xl"
                        >
                          Pasta de Arquivos
                        </button>
                      </div>
                      
                      <p className="text-[11px] text-app-ink-500 mt-4">
                        Formatos suportados: .pst, .ost, .mbox, .eml, .msg
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Cloud tab */}
              {activeTab === 'cloud' && (
                <div className="text-center py-6 animate-fadeIn">
                  <Cloud size={28} className="mx-auto mb-2 text-app-ink-500" />
                  <p className="text-xs text-app-ink-400 font-medium">Em breve</p>
                  <p className="text-[11px] text-app-ink-500 mt-1">
                    Integração com Google Drive, OneDrive e Dropbox
                  </p>
                </div>
              )}
            </>
          )}

          {/* Error display */}
          {error && (
            <div className="mt-3 px-3 py-2 rounded-xl bg-app-coral/10 border border-app-coral/20 text-app-coral text-xs animate-fadeIn">
              {error}
            </div>
          )}

          {/* Success display */}
          {successMsg && (
            <div className="mt-3 flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-app-accent/10 border border-app-accent/20 text-app-accent text-xs animate-fadeIn">
              <CheckCircle size={14} weight="fill" />
              {successMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
