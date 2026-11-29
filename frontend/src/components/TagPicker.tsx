import React, { useState, useEffect } from 'react';
import { Tag, createTag, assignTagToEmail, removeTagFromEmail } from '../lib/api';
import { useEmailStore } from '../store/emailStore';
import TagBadge from './TagBadge';
import { Plus, CheckCircle, PlusCircle, MagnifyingGlass } from '@phosphor-icons/react';
import * as Popover from '@radix-ui/react-popover';
import logger from '../lib/logger';

const COLORS = [
  '#ef4444', // red
  '#f97316', // orange
  '#facc15', // yellow
  '#22c55e', // green
  '#0ea5e9', // sky
  '#3b82f6', // blue
  '#6366f1', // indigo
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#64748b', // slate
];

interface TagPickerProps {
  emailId: string;
  emailTags: Tag[];
}

export default function TagPicker({ emailId, emailTags }: TagPickerProps) {
  const { tags: globalTags, loadTags, updateEmailTags } = useEmailStore();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedColor, setSelectedColor] = useState(COLORS[6]); // indigo

  useEffect(() => {
    if (open) {
      loadTags();
      setSearch('');
    }
  }, [open, loadTags]);

  const assignedTagIds = new Set(emailTags.map(t => t.id));

  const filteredTags = globalTags.filter(t =>
    t.name.toLowerCase().includes(search.toLowerCase())
  );

  const exactMatch = globalTags.find(t => t.name.toLowerCase() === search.toLowerCase());

  const handleAssign = async (tag: Tag) => {
    try {
      setLoading(true);
      await assignTagToEmail(emailId, tag.id);
      updateEmailTags(emailId, [...emailTags, tag]);
    } catch (e) {
      logger.error('Tag assign error:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async (tagId: string) => {
    try {
      setLoading(true);
      await removeTagFromEmail(emailId, tagId);
      updateEmailTags(emailId, emailTags.filter(t => t.id !== tagId));
    } catch (e) {
      logger.error('Tag remove error:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAndAssign = async () => {
    if (!search.trim()) return;
    try {
      setLoading(true);
      const newTag = await createTag(search.trim(), selectedColor);
      await loadTags();
      await assignTagToEmail(emailId, newTag.id);
      updateEmailTags(emailId, [...emailTags, newTag]);
      setSearch('');
    } catch (e) {
      logger.error('Tag create error:', e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {emailTags.map(tag => (
        <TagBadge key={tag.id} tag={tag} onRemove={() => handleRemove(tag.id)} />
      ))}

      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <button
            className="inline-flex items-center gap-1 px-2.5 py-[3px] text-[11px] font-medium rounded-md border border-dashed transition-all duration-150 cursor-pointer border-app-line text-app-ink-500 hover:border-app-accent hover:text-app-accent hover:bg-app-accent/5"
            title="Adicionar Tag"
          >
            <Plus size={10} /> Tag
          </button>
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Content
            sideOffset={6}
            align="start"
            className="z-[9995] w-[240px] bg-app-card border border-app-line rounded-xl shadow-lg p-3 flex flex-col gap-3 animate-scaleIn"
          >
            {/* Search input */}
            <div className="relative">
              <MagnifyingGlass
                size={12}
                className="absolute left-2 top-1/2 -translate-y-1/2 text-app-ink-500 pointer-events-none"
              />
              <input
                type="text"
                placeholder="Buscar ou criar tag…"
                className="w-full bg-app-tertiary border border-app-line rounded-lg pl-7 pr-2 py-1.5 text-xs text-app-ink-text outline-none focus:border-app-accent transition-colors"
                value={search}
                onChange={e => setSearch(e.target.value)}
                autoFocus
              />
            </div>

            {/* Tag list */}
            <div className="flex flex-col gap-0.5 max-h-[180px] overflow-y-auto">
              {filteredTags.length > 0 ? filteredTags.map(tag => {
                const isAssigned = assignedTagIds.has(tag.id);
                return (
                  <button
                    key={tag.id}
                    onClick={() => isAssigned ? handleRemove(tag.id) : handleAssign(tag)}
                    disabled={loading}
                    className="flex items-center justify-between p-1.5 rounded-lg cursor-pointer bg-transparent border-none hover:bg-app-hover transition-colors w-full"
                  >
                    <TagBadge tag={tag} />
                    {isAssigned && (
                      <CheckCircle size={14} className="text-app-accent flex-shrink-0" weight="fill" />
                    )}
                  </button>
                );
              }) : (
                <p className="text-[11px] text-app-ink-500 text-center py-2">
                  {search.trim() ? 'Nenhuma tag encontrada' : 'Sem tags criadas'}
                </p>
              )}
            </div>

            {/* Create new tag */}
            {search.trim() !== '' && !exactMatch && (
              <div className="pt-3 border-t border-app-line flex flex-col gap-2">
                <span className="text-[11px] text-app-ink-400 font-medium">
                  Criar: <span className="italic">"{search}"</span>
                </span>

                {/* Color palette */}
                <div className="flex gap-1.5 flex-wrap">
                  {COLORS.map(c => (
                    <button
                      key={c}
                      onClick={() => setSelectedColor(c)}
                      className={`w-5 h-5 rounded-full cursor-pointer transition-all outline-none flex-shrink-0 ${
                        selectedColor === c ? 'scale-125 ring-2 ring-white/20' : ''
                      }`}
                      style={{ backgroundColor: c }}
                      title={c}
                    />
                  ))}
                </div>

                <button
                  onClick={handleCreateAndAssign}
                  disabled={loading}
                  className="flex items-center justify-center gap-1.5 w-full py-1.5 rounded-lg text-xs font-bold text-app-bg bg-app-accent hover:opacity-90 transition-all disabled:opacity-50 shadow-glow"
                >
                  <PlusCircle size={14} weight="fill" />
                  Criar e Atribuir
                </button>
              </div>
            )}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
