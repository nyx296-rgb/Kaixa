import React, { useEffect, useState } from 'react';
import * as api from '../../lib/api';
import { UserPlus, Trash, Clock, X, Spinner, Shield, Users, FolderOpen, CheckCircle } from '@phosphor-icons/react';

function formatDate(ts: number | null): string {
  if (!ts) return 'Sem expiração';
  return new Date(ts * 1000).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function daysFromNow(days: number): number {
  return Math.floor(Date.now() / 1000) + days * 86400;
}

interface GroupOption {
  value: string;
  label: string;
}

export default function AdminPanel({ onClose }: { onClose: () => void }) {
  const [users, setUsers] = useState<api.BetaUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newUser, setNewUser] = useState({ username: '', password: '', expiryDays: 30 });
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [showGroupManagement, setShowGroupManagement] = useState(false);
  const [groups, setGroups] = useState<api.GroupSchema[]>([]);
  const [groupOptions, setGroupOptions] = useState<GroupOption[]>([
    { value: 'group_1', label: 'Grupo Geral' },
    { value: 'group_2', label: 'Grupo Premium' },
    { value: 'group_3', label: 'Grupo Enterprise' },
  ]);
  const [selectedGroup, setSelectedGroup] = useState<{ value: string; label: string }>({ value: '', label: '' });

  const expiryDaysList = [7, 14, 30, 60, 90, 0];

  // Pre-render option strings to avoid esbuild parser issues with { } inside <select>
  const renderOptions = groupOptions.map((g) => '<option value="' + g.value + '">' + g.label + '</option>').join('');
  const renderOptionsAssign = groups.map((g) => '<option value="' + g.id + '">' + g.name + '</option>').join('');

  const loadUsers = async () => {
    setLoading(true);
    try {
      const data = await api.listUsers();
      setUsers(data);
    } catch {
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  const loadGroups = async () => {
    try {
      const data = await api.listGroups();
      setGroups(data);
      setGroupOptions(
        data.map((g) => ({ value: g.id, label: g.name })).concat([
          { value: 'group_1', label: 'Grupo Geral' },
          { value: 'group_2', label: 'Grupo Premium' },
          { value: 'group_3', label: 'Grupo Enterprise' },
        ])
      );
    } catch {
      setGroups([]);
    }
  };

  useEffect(() => {
    loadUsers();
    loadGroups();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    try {
      const expires_at = newUser.expiryDays > 0 ? daysFromNow(newUser.expiryDays) : null;
      await api.createBetaUser(newUser.username, newUser.password, expires_at);
      setNewUser({ username: '', password: '', expiryDays: 30 });
      setShowCreate(false);
      await loadUsers();
      await loadGroups();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Erro ao criar usuário');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (userId: string) => {
    if (!confirm('Excluir este usuário?')) return;
    try {
      await api.deleteUser(userId);
      await loadUsers();
      await loadGroups();
    } catch {
      // silently fail
    }
  };

  const handleExtend = async (userId: string, days: number) => {
    const newExpiry = daysFromNow(days);
    try {
      await api.updateUser(userId, { expires_at: newExpiry });
      await loadUsers();
    } catch {
      // silently fail
    }
  };

  const isExpired = (u: api.BetaUser) => u.expires_at !== null && u.expires_at < Date.now() / 1000;

  let editingUser: string | null = null;

  const handleAssignGroup = (userId: string) => {
    editingUser = userId;
    setShowGroupManagement(true);
  };

  const handleSaveGroup = () => {
    if (editingUser && selectedGroup.value) {
      api.assignUserToGroup(editingUser, selectedGroup.value).then(() => {
        loadUsers();
        loadGroups();
        setShowGroupManagement(false);
        editingUser = null;
        setSelectedGroup({ value: '', label: '' });
      }).catch(() => {
        // silently fail
      });
    }
  };

  return (
    <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/70 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-[680px] max-h-[90vh] bg-app-panel border border-app-line rounded-2xl shadow-2xl flex flex-col">
        <div className="px-5 py-4 border-b border-app-line flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield size={18} className="text-app-amber" weight="fill" />
            <span className="text-sm font-bold text-app-ink-text">Painel Admin</span>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-app-ink-500 hover:bg-app-hover hover:text-app-ink-text transition-colors">
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div>
              <div className="text-2xl font-bold text-app-ink-text">{users.length}</div>
              <div className="text-xs text-app-ink-400">Usuários</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-app-ink-text">{groups.length}</div>
              <div className="text-xs text-app-ink-400">Grupos</div>
            </div>
          </div>

          {showCreate && (
            <form>
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div>
                  <label className="block text-xs text-app-ink-400 mb-1">Usuário</label>
                  <input
                    value={newUser.username}
                    onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                    required minLength={3}
                    className="w-full px-3 py-2 text-sm bg-app-bg border border-app-line rounded-xl text-app-ink-text focus:outline-none focus:border-app-accent"
                  />
                </div>
                <div>
                  <label className="block text-xs text-app-ink-400 mb-1">Senha</label>
                  <input
                    type="password"
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    required minLength={6}
                    className="w-full px-3 py-2 text-sm bg-app-bg border border-app-line rounded-xl text-app-ink-text focus:outline-none focus:border-app-accent"
                  />
                </div>
              </div>
              <div className="mb-3">
                <label className="block text-xs text-app-ink-400 mb-1">Expiração (dias)</label>
                <div className="flex gap-2 flex-wrap">
                  {expiryDaysList.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setNewUser({ ...newUser, expiryDays: d })}
                      className="px-3 py-1.5 text-xs font-bold rounded-xl border bg-app-bg border-app-line text-app-ink-400 hover:border-app-accent/50"
                    >
                      {d === 0 ? 'Sem limite' : d + 'd'}
                    </button>
                  ))}
                </div>
              </div>
              {error && (
                <div className="px-3 py-2 mb-3 text-xs text-app-coral bg-app-coral/10 rounded-xl">
                  {error}
                </div>
              )}
              <button type="submit" disabled={creating} className="btn btn-primary w-full">
                {creating ? <Spinner size={14} className="animate-spin" /> : 'Criar'}
              </button>
            </form>
          )}

          <div>
            <h3 className="text-sm font-medium text-app-ink-text">
              {showGroupManagement ? 'Gerenciar Grupos' : 'Atribuir Grupo'}
            </h3>
            <button
              className="btn btn-sm text-app-ink-400 hover:text-app-ink-text"
              onClick={() => setShowGroupManagement(false)}
            >
              Fechar
            </button>
          </div>

          {showGroupManagement && (
            <div>
              {groups.length > 0 ? (
                <>
                  <p className="text-xs text-app-ink-500 mb-2">
                    Selecione um grupo para atribuir a um usuário:
                  </p>
                  <select>{renderOptions}</select>
                </>
              ) : (
                <p className="text-xs text-app-ink-500 mb-2">
                  Nenhum grupo cadastrado no backend. Os grupos 'group_1', 'group_2', 'group_3' são padrões.
                </p>
              )}
              {showGroupManagement && (
                <div className="flex gap-2">
                  <button onClick={() => setShowGroupManagement(false)} className="p-2 rounded-lg text-app-ink-500 hover:bg-app-hover">Cancelar</button>
                  <button onClick={() => setShowGroupManagement(false)} className="btn btn-primary">Fechar</button>
                </div>
              )}
            </div>
          )}

          {editingUser && (
            <div>
              <h3 className="text-sm font-medium text-app-ink-text mb-3">
                Atribuir grupo a {users.find((u) => u.id === editingUser)?.username || 'usuário'}
              </h3>
              <select>{renderOptionsAssign}</select>
              <div className="flex gap-2">
                <button onClick={() => setShowGroupManagement(false)} className="p-2 rounded-lg text-app-ink-500 hover:bg-app-hover">Cancelar</button>
                <button onClick={handleSaveGroup} className="btn btn-primary">Atribuir</button>
              </div>
            </div>
          )}

          {loading ? (
            <div className="py-8 text-center text-app-ink-500">
              <Spinner size={20} className="animate-spin mx-auto" />
            </div>
          ) : users.length === 0 ? (
            <div className="py-8 text-center text-app-ink-500 text-sm">
              Nenhum usuário cadastrado
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {users.map((u) => (
                <div key={u.id} className="p-3 rounded-xl border flex items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-app-ink-text">
                      {u.username}
                      {isExpired(u) && <span className="ml-2 text-[11px] text-app-coral">expirado</span>}
                    </div>
                    <div className="text-[11px] text-app-ink-500 mt-0.5">
                      Criado: {formatDate(u.created_at)} · Expira: {formatDate(u.expires_at)}
                      {u.group_id && <span className="text-xs text-app-ink-400">Grupo: " + u.group_id + "</span>}
                    </div>
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    <button
                      className="p-1.5 rounded-lg text-app-ink-500 hover:text-app-ink-text hover:bg-app-hover"
                      title="Estender 30 dias"
                      onClick={() => handleExtend(u.id, 30)}
                    >
                      <Clock size={14} />
                    </button>
                    <button
                      className="p-1.5 rounded-lg text-app-ink-500 hover:text-app-coral hover:bg-app-hover"
                      title="Excluir"
                      onClick={() => handleDelete(u.id)}
                    >
                      <Trash size={14} />
                    </button>
                    <button
                      className="p-1.5 rounded-lg text-app-ink-500 hover-text-app-accent hover-bg-app-hover"
                      title="Atribuir/alterar grupo"
                      onClick={() => handleAssignGroup(u.id)}
                    >
                      <FolderOpen size={14} />
                    </button>
                  </div>
                  <div className="text-[10px] text-app-ink-500 mt-1">
                    {u.group_id ? 'Grupo: ' + u.group_id : 'Sem grupo atribuído'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
