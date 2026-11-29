import React, { useState } from 'react';
import { X, Tag, Trash, PencilSimple, Check, XCircle } from '@phosphor-icons/react';
import { useEmailStore } from '../../store/emailStore';
import { updateTag, deleteTag } from '../../lib/api';
import logger from '../../lib/logger';

const COLORS = [
  '#ef4444', '#f97316', '#facc15', '#22c55e', '#0ea5e9',
  '#3b82f6', '#6366f1', '#8b5cf6', '#ec4899', '#64748b'
];

export default function TagManagerModal() {
  const setShowTagManagerModal = useEmailStore((s) => s.setShowTagManagerModal);
  const tags = useEmailStore((s) => s.tags);
  const loadTags = useEmailStore((s) => s.loadTags);
  const loadEmails = useEmailStore((s) => s.loadEmails);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleEditStart = (tag: any) => {
    setEditingId(tag.id);
    setEditName(tag.name);
    setEditColor(tag.color);
  };

  const handleEditCancel = () => {
    setEditingId(null);
  };

  const handleSave = async (id: string) => {
    if (!editName.trim()) return;
    try {
      setLoading(true);
      await updateTag(id, editName.trim(), editColor);
      await loadTags();
      await loadEmails();
      setEditingId(null);
    } catch (e) {
      logger.error('Tag update error:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    try {
      setLoading(true);
      await deleteTag(id);
      await loadTags();
      await loadEmails();
    } catch (e) {
      logger.error('Tag delete error:', e);
    } finally {
      setLoading(false);
      setConfirmDeleteId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-app-card border border-app-line rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden flex flex-col max-h-[80vh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-app-line bg-app-panel">
          <div className="flex items-center gap-2">
            <Tag size={16} className="text-app-accent" />
            <h2 className="text-sm font-bold text-app-ink-text">Gerenciar Tags</h2>
          </div>
          <button
            onClick={() => setShowTagManagerModal(false)}
            className="p-1.5 rounded-lg hover:bg-app-hover transition-colors text-app-ink-500 hover:text-app-ink-text"
          >
            <X size={16} />
          </button>
        </div>

        <div className="overflow-y-auto p-4 flex-1">
          {tags.length === 0 ? (
            <div className="text-center py-8 text-app-ink-500">
              <p className="text-sm">Nenhuma tag criada.</p>
              <p className="text-[11px] mt-1">Crie tags ao visualizar um e-mail.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {tags.map(tag => (
                <div key={tag.id} className="flex items-center justify-between p-3 rounded-xl bg-app-tertiary border border-app-line">
                  {editingId === tag.id ? (
                    <div className="flex-1 flex flex-col gap-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={e => setEditName(e.target.value)}
                          className="flex-1 px-3 py-1.5 text-sm rounded-lg bg-app-bg border border-app-line text-app-ink-text focus:outline-none focus:border-app-accent"
                          autoFocus
                        />
                        <button onClick={() => handleSave(tag.id)} disabled={loading || !editName.trim()} className="p-1.5 rounded-lg bg-app-accent/20 text-app-accent hover:bg-app-accent/30">
                          <Check size={14} weight="bold" />
                        </button>
                        <button onClick={handleEditCancel} disabled={loading} className="p-1.5 rounded-lg bg-app-coral/20 text-app-coral hover:bg-app-coral/30">
                          <XCircle size={14} />
                        </button>
                      </div>
                      <div className="flex gap-2 items-center">
                        {COLORS.map(c => (
                          <button
                            key={c}
                            onClick={() => setEditColor(c)}
                            className={`w-5 h-5 rounded-full transition-all ${editColor === c ? 'scale-125 ring-2 ring-white/20' : ''}`}
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-3 flex-1">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: tag.color }} />
                        <span className="text-sm font-medium text-app-ink-text">{tag.name}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={() => handleEditStart(tag)} disabled={loading} className="p-1.5 rounded-lg text-app-ink-500 hover:text-app-ink-text hover:bg-app-hover">
                          <PencilSimple size={14} />
                        </button>
                        <button
                          onClick={() => handleDelete(tag.id)}
                          disabled={loading}
                          title={confirmDeleteId === tag.id ? 'Clique para confirmar exclusão' : 'Excluir tag'}
                          className={`p-1.5 rounded-lg transition-all ${
                            confirmDeleteId === tag.id
                              ? 'text-app-coral bg-app-coral/20'
                              : 'text-app-ink-500 hover:text-app-coral hover:bg-app-hover'
                          }`}
                        >
                          <Trash size={14} />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
