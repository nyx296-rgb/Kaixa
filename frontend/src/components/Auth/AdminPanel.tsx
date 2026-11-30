import React, { useEffect, useMemo, useState } from 'react';
import * as api from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import {
  UserPlus, Trash, Clock, X, Spinner, Shield, Users, FolderOpen, Plus,
} from '@phosphor-icons/react';

const EXPIRY_DAYS = [7, 14, 30, 60, 90, 0];

function formatTs(ts: number | null | undefined): string {
  if (!ts) return '—';
  return new Date(ts * 1000).toLocaleDateString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  });
}

function daysFromNow(days: number): number {
  return Math.floor(Date.now() / 1000) + days * 86400;
}

type Tab = 'users' | 'groups';

export default function AdminPanel({ onClose }: { onClose: () => void }) {
  const currentUser = useAuthStore((s) => s.user);
  const canManageRoles = currentUser?.role === 'superadmin';

  const [tab, setTab] = useState<Tab>('users');
  const [users, setUsers] = useState<api.BetaUser[]>([]);
  const [groups, setGroups] = useState<api.GroupSchema[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [loadingGroups, setLoadingGroups] = useState(true);

  const [showCreateUser, setShowCreateUser] = useState(false);
  const [newUser, setNewUser] = useState({ username: '', password: '', expiryDays: 30, groupId: '' });
  const [creatingUser, setCreatingUser] = useState(false);

  const [newGroup, setNewGroup] = useState({ name: '', description: '' });
  const [creatingGroup, setCreatingGroup] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const groupNameById = useMemo(() => {
    const map = new Map<string, string>();
    groups.forEach((g) => map.set(g.id, g.name));
    return map;
  }, [groups]);

  const loadUsers = async () => {
    setLoadingUsers(true);
    try {
      setUsers(await api.listUsers());
    } catch {
      setError('Não foi possível carregar os usuários.');
      setUsers([]);
    } finally {
      setLoadingUsers(false);
    }
  };

  const loadGroups = async () => {
    setLoadingGroups(true);
    try {
      setGroups(await api.listGroups());
    } catch {
      setGroups([]);
    } finally {
      setLoadingGroups(false);
    }
  };

  useEffect(() => {
    loadUsers();
    loadGroups();
  }, []);

  const refresh = async () => {
    await Promise.all([loadUsers(), loadGroups()]);
  };

  const isExpired = (u: api.BetaUser) =>
    u.expires_at !== null && u.expires_at < Date.now() / 1000;

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingUser(true);
    setError('');
    setNotice('');
    try {
      const expires_at = newUser.expiryDays > 0 ? daysFromNow(newUser.expiryDays) : null;
      await api.createBetaUser(
        newUser.username.trim(),
        newUser.password,
        expires_at,
        newUser.groupId || null,
      );
      setNewUser({ username: '', password: '', expiryDays: 30, groupId: '' });
      setShowCreateUser(false);
      setNotice('Usuário criado.');
      await refresh();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Erro ao criar usuário');
    } finally {
      setCreatingUser(false);
    }
  };

  const handleDeleteUser = async (u: api.BetaUser) => {
    if (!confirm(`Excluir o usuário "${u.username}"?`)) return;
    setBusyId(u.id);
    setError('');
    setNotice('');
    try {
      await api.deleteUser(u.id);
      await refresh();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Erro ao excluir usuário');
    } finally {
      setBusyId(null);
    }
  };

  const handleExtend = async (u: api.BetaUser, days: number) => {
    setBusyId(u.id);
    setError('');
    setNotice('');
    try {
      const now = Math.floor(Date.now() / 1000);
      const base = u.expires_at && u.expires_at > now ? u.expires_at : now;
      await api.updateUser(u.id, { expires_at: base + days * 86400 });
      await loadUsers();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Erro ao estender expiração');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleAdmin = async (u: api.BetaUser) => {
    const nextRole = u.role === 'admin' ? 'beta' : 'admin';
    setBusyId(u.id);
    setError('');
    setNotice('');
    try {
      await api.updateUser(u.id, { role: nextRole });
      setNotice(
        nextRole === 'admin'
          ? `Acesso administrativo concedido a ${u.username}. O botão Admin aparece ao entrar.`
          : `Acesso administrativo removido de ${u.username}.`,
      );
      await loadUsers();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Erro ao alterar permissão');
    } finally {
      setBusyId(null);
    }
  };

  const handleSetGroup = async (u: api.BetaUser, groupId: string) => {
    setBusyId(u.id);
    setError('');
    setNotice('');
    try {
      await api.updateUser(u.id, { group_id: groupId || null });
      await refresh();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Erro ao atribuir grupo');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroup.name.trim()) return;
    setCreatingGroup(true);
    setError('');
    setNotice('');
    try {
      await api.createGroup(newGroup.name.trim(), newGroup.description.trim() || undefined);
      setNewGroup({ name: '', description: '' });
      setNotice('Grupo criado.');
      await loadGroups();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Erro ao criar grupo');
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleDeleteGroup = async (g: api.GroupSchema) => {
    if (!confirm(`Excluir o grupo "${g.name}"? Os usuários serão desvinculados.`)) return;
    setBusyId(g.id);
    setError('');
    setNotice('');
    try {
      await api.deleteGroup(g.id);
      await refresh();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Erro ao excluir grupo');
    } finally {
      setBusyId(null);
    }
  };

  const tabClass = (active: boolean) =>
    `px-3 py-2 text-[12px] border-b-2 -mb-px transition-colors ${
      active
        ? 'border-app-accent text-app-ink-text font-semibold'
        : 'border-transparent text-app-ink-500 hover:text-app-ink-text'
    }`;

  return (
    <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/70 p-4 animate-fadeIn">
      <div className="w-full max-w-[760px] max-h-[90vh] bg-app-panel border border-app-line rounded-md flex flex-col">
        <div className="px-4 py-3 border-b border-app-line flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield size={16} className="text-app-amber" weight="fill" />
            <span className="text-[13px] font-semibold text-app-ink-text">Administração</span>
            <span className="font-mono text-[10px] text-app-ink-500">
              {currentUser?.role === 'superadmin' ? 'superadmin' : 'admin'}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-sm text-app-ink-500 hover:bg-app-hover hover:text-app-ink-text transition-colors"
            aria-label="Fechar painel"
          >
            <X size={15} />
          </button>
        </div>

        <div className="flex items-center gap-1 px-4 border-b border-app-line">
          <button className={tabClass(tab === 'users')} onClick={() => setTab('users')}>
            Usuários ({users.length})
          </button>
          <button className={tabClass(tab === 'groups')} onClick={() => setTab('groups')}>
            Grupos ({groups.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {error && (
            <div className="mb-3 px-3 py-2 text-[11px] text-app-coral bg-app-coral/10 border border-app-coral/30 rounded-sm">
              {error}
            </div>
          )}
          {notice && (
            <div className="mb-3 px-3 py-2 text-[11px] text-app-emerald bg-app-emerald/10 border border-app-emerald/30 rounded-sm">
              {notice}
            </div>
          )}

          {tab === 'users' && (
            <>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] text-app-ink-500">
                  {users.length} usuário(s) cadastrado(s)
                </span>
                <button
                  onClick={() => { setShowCreateUser((v) => !v); setError(''); }}
                  className="btn btn-ghost text-[11px] h-7 px-2.5"
                >
                  {showCreateUser ? <X size={12} /> : <UserPlus size={12} />}
                  <span>{showCreateUser ? 'Cancelar' : 'Novo usuário'}</span>
                </button>
              </div>

              {showCreateUser && (
                <form
                  onSubmit={handleCreateUser}
                  className="mb-4 p-3 border border-app-line rounded-sm bg-app-bg"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] uppercase tracking-wide text-app-ink-500 mb-1">
                        Usuário
                      </label>
                      <input
                        value={newUser.username}
                        onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                        required
                        minLength={3}
                        maxLength={30}
                        autoComplete="off"
                        className="w-full px-2.5 py-1.5 text-[12px] bg-app-card border border-app-line rounded-sm text-app-ink-text focus:outline-none focus:border-app-accent"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase tracking-wide text-app-ink-500 mb-1">
                        Senha
                      </label>
                      <input
                        type="password"
                        value={newUser.password}
                        onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        className="w-full px-2.5 py-1.5 text-[12px] bg-app-card border border-app-line rounded-sm text-app-ink-text focus:outline-none focus:border-app-accent"
                      />
                    </div>
                  </div>

                  <div className="mt-3">
                    <label className="block text-[10px] uppercase tracking-wide text-app-ink-500 mb-1">
                      Expiração
                    </label>
                    <div className="flex gap-1.5 flex-wrap">
                      {EXPIRY_DAYS.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setNewUser({ ...newUser, expiryDays: d })}
                          className={`px-2.5 py-1 text-[11px] rounded-sm border transition-colors ${
                            newUser.expiryDays === d
                              ? 'border-app-accent text-app-accent bg-app-accent/10'
                              : 'border-app-line text-app-ink-500 hover:text-app-ink-text hover:bg-app-hover'
                          }`}
                        >
                          {d === 0 ? 'Sem limite' : `${d}d`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-3">
                    <label className="block text-[10px] uppercase tracking-wide text-app-ink-500 mb-1">
                      Grupo
                    </label>
                    <select
                      value={newUser.groupId}
                      onChange={(e) => setNewUser({ ...newUser, groupId: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-[12px] bg-app-card border border-app-line rounded-sm text-app-ink-text focus:outline-none focus:border-app-accent"
                    >
                      <option value="">Sem grupo</option>
                      {groups.map((g) => (
                        <option key={g.id} value={g.id}>{g.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="mt-3 flex justify-end">
                    <button type="submit" disabled={creatingUser} className="btn btn-primary h-7 px-3 text-[11px]">
                      {creatingUser ? <Spinner size={12} className="animate-spin" /> : 'Criar usuário'}
                    </button>
                  </div>
                </form>
              )}

              {loadingUsers ? (
                <div className="py-8 text-center text-app-ink-500">
                  <Spinner size={18} className="animate-spin mx-auto" />
                </div>
              ) : users.length === 0 ? (
                <div className="py-8 text-center text-[12px] text-app-ink-500">
                  Nenhum usuário cadastrado.
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {users.map((u) => (
                    <div key={u.id} className="p-3 border border-app-line rounded-sm bg-app-bg/40">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[12.5px] font-semibold text-app-ink-text truncate">
                              {u.username}
                            </span>
                            {u.role === 'admin' && (
                              <span className="px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-app-amber bg-app-amber/10 border border-app-amber/30 rounded-sm">
                                ADMIN
                              </span>
                            )}
                            {isExpired(u) && (
                              <span className="text-[10px] text-app-coral">expirado</span>
                            )}
                          </div>
                          <div className="mt-1 font-mono text-[10px] text-app-ink-500">
                            criado {formatTs(u.created_at)} · expira {u.expires_at ? formatTs(u.expires_at) : 'sem limite'}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {canManageRoles && (
                            <button
                              onClick={() => handleToggleAdmin(u)}
                              disabled={busyId === u.id}
                              title={u.role === 'admin' ? 'Revogar acesso administrativo' : 'Conceder acesso administrativo'}
                              aria-label={u.role === 'admin' ? 'Revogar acesso administrativo' : 'Conceder acesso administrativo'}
                              className={`p-1.5 rounded-sm border border-app-line transition-colors hover:bg-app-hover ${
                                u.role === 'admin' ? 'text-app-amber' : 'text-app-ink-500 hover:text-app-amber'
                              }`}
                            >
                              <Shield size={13} weight={u.role === 'admin' ? 'fill' : 'regular'} />
                            </button>
                          )}
                          <button
                            onClick={() => handleExtend(u, 30)}
                            disabled={busyId === u.id}
                            title="Estender 30 dias"
                            aria-label="Estender 30 dias"
                            className="p-1.5 rounded-sm border border-app-line text-app-ink-500 hover:text-app-ink-text hover:bg-app-hover transition-colors"
                          >
                            <Clock size={13} />
                          </button>
                          <button
                            onClick={() => handleDeleteUser(u)}
                            disabled={busyId === u.id}
                            title="Excluir usuário"
                            aria-label="Excluir usuário"
                            className="p-1.5 rounded-sm border border-app-line text-app-ink-500 hover:text-app-coral hover:bg-app-hover transition-colors"
                          >
                            <Trash size={13} />
                          </button>
                        </div>
                      </div>

                      <div className="mt-2 flex items-center gap-2">
                        <span className="text-[9.5px] uppercase tracking-wide text-app-ink-500">Grupo</span>
                        <select
                          value={u.group_id ?? ''}
                          onChange={(e) => handleSetGroup(u, e.target.value)}
                          disabled={busyId === u.id}
                          className="px-2 py-1 text-[11px] bg-app-card border border-app-line rounded-sm text-app-ink-text focus:outline-none focus:border-app-accent"
                        >
                          <option value="">Sem grupo</option>
                          {groups.map((g) => (
                            <option key={g.id} value={g.id}>{g.name}</option>
                          ))}
                        </select>
                        {u.group_id && !groupNameById.has(u.group_id) && (
                          <span className="text-[10px] text-app-coral">grupo inexistente</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {tab === 'groups' && (
            <>
              <form
                onSubmit={handleCreateGroup}
                className="mb-4 p-3 border border-app-line rounded-sm bg-app-bg"
              >
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_1.5fr_auto] gap-2 items-end">
                  <div>
                    <label className="block text-[10px] uppercase tracking-wide text-app-ink-500 mb-1">
                      Nome
                    </label>
                    <input
                      value={newGroup.name}
                      onChange={(e) => setNewGroup({ ...newGroup, name: e.target.value })}
                      required
                      maxLength={60}
                      placeholder="Ex.: Financeiro"
                      className="w-full px-2.5 py-1.5 text-[12px] bg-app-card border border-app-line rounded-sm text-app-ink-text focus:outline-none focus:border-app-accent"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-wide text-app-ink-500 mb-1">
                      Descrição
                    </label>
                    <input
                      value={newGroup.description}
                      onChange={(e) => setNewGroup({ ...newGroup, description: e.target.value })}
                      placeholder="Opcional"
                      className="w-full px-2.5 py-1.5 text-[12px] bg-app-card border border-app-line rounded-sm text-app-ink-text focus:outline-none focus:border-app-accent"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={creatingGroup || !newGroup.name.trim()}
                    className="btn btn-primary h-7 px-3 text-[11px]"
                  >
                    {creatingGroup ? <Spinner size={12} className="animate-spin" /> : <Plus size={12} />}
                    <span>Criar</span>
                  </button>
                </div>
              </form>

              {loadingGroups ? (
                <div className="py-8 text-center text-app-ink-500">
                  <Spinner size={18} className="animate-spin mx-auto" />
                </div>
              ) : groups.length === 0 ? (
                <div className="py-8 text-center text-[12px] text-app-ink-500">
                  Nenhum grupo cadastrado.
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {groups.map((g) => (
                    <div
                      key={g.id}
                      className="p-3 border border-app-line rounded-sm bg-app-bg/40 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <FolderOpen size={13} className="text-app-accent shrink-0" />
                          <span className="text-[12.5px] font-semibold text-app-ink-text truncate">
                            {g.name}
                          </span>
                          <span className="font-mono text-[10px] text-app-ink-500">
                            {g.member_count ?? 0} membro(s)
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-app-ink-500">
                          {g.description || 'Sem descrição'}
                        </div>
                      </div>
                      <button
                        onClick={() => handleDeleteGroup(g)}
                        disabled={busyId === g.id}
                        title="Excluir grupo"
                        aria-label="Excluir grupo"
                        className="p-1.5 rounded-sm border border-app-line text-app-ink-500 hover:text-app-coral hover:bg-app-hover transition-colors shrink-0"
                      >
                        <Trash size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-app-line flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[10px] text-app-ink-500">
            <Users size={12} />
            {canManageRoles
              ? 'Use o escudo no usuário para conceder acesso ao painel.'
              : 'Somente o superadmin altera permissões.'}
          </span>
          <button onClick={onClose} className="btn btn-ghost h-7 px-3 text-[11px]">Fechar</button>
        </div>
      </div>
    </div>
  );
}
