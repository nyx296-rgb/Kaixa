import React, { useEffect, useState } from 'react';
import * as api from '../../lib/api';
import { UserPlus, Trash, Clock, X, Spinner, Shield, Users } from '@phosphor-icons/react';

function formatDate(ts: number | null): string {
  if (!ts) return 'Sem expiração';
  return new Date(ts * 1000).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function daysFromNow(days: number): number {
  return Math.floor(Date.now() / 1000) + days * 86400;
}

export default function AdminPanel({ onClose }: { onClose: () => void }) {
  const [users, setUsers] = useState<api.BetaUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newUser, setNewUser] = useState({ username: '', password: '', expiryDays: 30 });
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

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

  useEffect(() => { loadUsers(); }, []);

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

  return (
    <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/70 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-[560px] max-h-[85vh] bg-app-panel border border-app-line rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-scaleIn">
        {/* Header */}
        <div className="px-5 py-4 border-b border-app-line flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield size={18} className="text-app-amber" weight="fill" />
            <span className="text-sm font-bold text-app-ink-text">
              Painel Admin
            </span>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-app-ink-500 hover:bg-app-hover hover:text-app-ink-text transition-colors">
            <X size={16} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* Create button */}
          <div className="flex justify-between items-center mb-4">
            <span className="text-sm text-app-ink-400">
              <Users size={14} className="inline-block mr-1.5 -mt-0.5" />
              {users.length} beta tester{users.length !== 1 ? 's' : ''}
            </span>
            <button className="btn btn-primary" onClick={() => setShowCreate(!showCreate)}>
              <UserPlus size={14} />
              Criar usuário
            </button>
          </div>

          {/* Create form */}
          {showCreate && (
            <form onSubmit={handleCreate} className="p-4 mb-4 bg-app-tertiary rounded-xl border border-app-line">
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
                    type="password" value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    required minLength={6}
                    className="w-full px-3 py-2 text-sm bg-app-bg border border-app-line rounded-xl text-app-ink-text focus:outline-none focus:border-app-accent"
                  />
                </div>
              </div>
              <div className="mb-3">
                <label className="block text-xs text-app-ink-400 mb-1">Expiração (dias)</label>
                <div className="flex gap-2 flex-wrap">
                  {[7, 14, 30, 60, 90, 0].map((d) => (
                    <button
                      key={d} type="button"
                      onClick={() => setNewUser({ ...newUser, expiryDays: d })}
                      className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-all ${
                        newUser.expiryDays === d
                          ? 'bg-app-accent border-app-accent text-app-bg'
                          : 'bg-app-bg border-app-line text-app-ink-400 hover:border-app-accent/50'
                      }`}
                    >
                      {d === 0 ? 'Sem limite' : `${d}d`}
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

          {/* User list */}
          {loading ? (
            <div className="py-8 text-center text-app-ink-500">
              <Spinner size={20} className="animate-spin mx-auto" />
            </div>
          ) : users.length === 0 ? (
            <div className="py-8 text-center text-app-ink-500 text-sm">
              Nenhum beta tester cadastrado
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {users.map((u) => (
                <div key={u.id} className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                  isExpired(u) 
                    ? 'bg-app-coral/5 border-app-coral/20' 
                    : 'bg-app-tertiary border-app-line'
                }`}>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-app-ink-text">
                      {u.username}
                      {isExpired(u) && (
                        <span className="ml-2 text-[11px] text-app-coral">expirado</span>
                      )}
                    </div>
                    <div className="text-[11px] text-app-ink-500 mt-0.5">
                      Criado: {formatDate(u.created_at)} · Expira: {formatDate(u.expires_at)}
                    </div>
                  </div>
                  <div className="flex gap-1 flex-shrink-0">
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
