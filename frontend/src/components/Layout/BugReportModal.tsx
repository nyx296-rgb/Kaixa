import React, { useState } from 'react';
import { Bug, X, PaperPlaneTilt, Spinner, CheckCircle } from '@phosphor-icons/react';
import { reportBug } from '../../lib/api';

interface Props {
  onClose: () => void;
}

export default function BugReportModal({ onClose }: Props) {
  const [description, setDescription] = useState('');
  const [steps, setSteps] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (!description.trim()) {
      setError('Descreva o bug encontrado.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await reportBug(description.trim(), steps.trim());
      setSent(true);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Falha ao enviar reporte. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="attachment-modal-overlay flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-app-card border border-app-line rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-scaleIn"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-app-line flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bug size={18} className="text-app-coral" />
            <h2 className="text-sm font-bold text-app-ink-text">Reportar Bug</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-app-ink-500 hover:bg-app-hover hover:text-app-ink-text transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 bg-app-bg">
          {sent ? (
            <div className="flex flex-col items-center gap-3 py-6">
              <CheckCircle size={32} className="text-app-accent" weight="fill" />
              <p className="text-sm text-app-ink-400 text-center">
                Bug reportado com sucesso! O admin foi notificado.
              </p>
              <button onClick={onClose} className="btn btn-primary mt-2">
                Fechar
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-app-ink-400 mb-1">
                  Descrição do bug *
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Descreva o que aconteceu..."
                  rows={4}
                  className="w-full px-3 py-2 rounded-xl bg-app-panel border border-app-line text-sm text-app-ink-text placeholder:text-app-ink-500 focus:outline-none focus:ring-1 focus:ring-app-accent resize-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-app-ink-400 mb-1">
                  Passos para reproduzir (opcional)
                </label>
                <textarea
                  value={steps}
                  onChange={(e) => setSteps(e.target.value)}
                  placeholder="1. Cliquei em...&#10;2. Acessei...&#10;3. Então..."
                  rows={3}
                  className="w-full px-3 py-2 rounded-xl bg-app-panel border border-app-line text-sm text-app-ink-text placeholder:text-app-ink-500 focus:outline-none focus:ring-1 focus:ring-app-accent resize-none"
                />
              </div>
              {error && (
                <p className="text-xs text-app-coral">{error}</p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        {!sent && (
          <div className="px-5 py-3 border-t border-app-line bg-app-panel flex justify-end gap-2">
            <button onClick={onClose} className="btn btn-ghost">
              Cancelar
            </button>
            <button
              onClick={handleSubmit}
              disabled={loading || !description.trim()}
              className="btn btn-primary flex items-center gap-1.5 disabled:opacity-40"
            >
              {loading ? (
                <Spinner size={14} className="animate-spin" />
              ) : (
                <PaperPlaneTilt size={14} weight="fill" />
              )}
              Enviar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
