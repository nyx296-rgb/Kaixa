// components/Layout/Header.tsx
// Shell bar: marca, busca global e ações da sessão.

import React, { useState, useCallback } from 'react';
import { MagnifyingGlass, Keyboard, List, DownloadSimple, Moon, Sun, Shield } from '@phosphor-icons/react';
import { useAuthStore } from '../../store/authStore';
import { useEmailStore } from '../../store/emailStore';
import NotificationBanner from '../Notifications/NotificationBanner';

interface HeaderProps {
  onShowAdmin: () => void;
  onShowShortcuts: () => void;
}

export default function Header({ onShowAdmin, onShowShortcuts }: HeaderProps) {
  const { user, isAdmin } = useAuthStore();
  const searchQuery = useEmailStore((s) => s.searchQuery);
  const setSearchQuery = useEmailStore((s) => s.setSearchQuery);
  const setMainView = useEmailStore((s) => s.setMainView);
  const mainView = useEmailStore((s) => s.mainView);
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  const handleSearch = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
  }, [setSearchQuery]);

  const initials = (user?.username || '?').slice(0, 2).toUpperCase();

  return (
    <header className="h-12 px-3 lg:px-4 flex items-center gap-3 border-b border-app-line bg-app-bg shrink-0 z-20">
      <button
        className="lg:hidden p-1.5 -ml-1 text-app-ink-500 hover:text-app-ink-text rounded-sm hover:bg-app-hover transition-colors"
        onClick={() => useEmailStore.getState().setSidebarOpen(true)}
        aria-label="Abrir pastas"
      >
        <List size={20} />
      </button>

      <div className="flex items-center gap-2 shrink-0">
        <img
          src="/icone_logo.png"
          alt=""
          className="h-5 w-auto"
          onError={(e) => { e.currentTarget.src = '/logo.png'; }}
        />
        <span className="text-[14px] font-semibold tracking-tight text-app-ink-text">Kaixa</span>
      </div>

      <div className="flex-1 max-w-[430px] hidden md:block">
        <div
          className={`flex items-center h-[30px] px-2.5 gap-2 border rounded-sm transition-colors ${
            isSearchFocused
              ? 'border-app-accent bg-app-bg'
              : 'border-app-line bg-app-panel hover:border-app-ink-500'
          }`}
        >
          <MagnifyingGlass
            size={15}
            className={isSearchFocused ? 'text-app-accent' : 'text-app-ink-500'}
          />
          <input
            id="global-search"
            type="text"
            value={searchQuery}
            onChange={handleSearch}
            onFocus={() => setIsSearchFocused(true)}
            onBlur={() => setIsSearchFocused(false)}
            placeholder="Buscar mensagens"
            aria-label="Buscar mensagens"
            className="flex-1 min-w-0 bg-transparent text-[12.5px] text-app-ink-text placeholder-app-ink-500 focus:outline-none"
          />
          <kbd className="kbd">Ctrl</kbd>
          <kbd className="kbd">K</kbd>
        </div>
      </div>

      <div className="ml-auto flex items-center gap-1.5">
        <button
          onClick={() => setMainView('import')}
          className={`btn ${mainView === 'import' ? 'btn-primary' : 'btn-ghost'}`}
          title="Importar e indexar"
          aria-label="Importar e indexar"
        >
          <DownloadSimple size={15} />
          <span className="hidden sm:inline">Importar</span>
        </button>

        <span className="w-px h-5 bg-app-line mx-0.5 hidden sm:block" aria-hidden="true" />

        <button
          onClick={onShowShortcuts}
          className="btn btn-ghost"
          title="Atalhos de teclado"
          aria-label="Atalhos de teclado"
        >
          <Keyboard size={16} />
          <span className="hidden lg:inline">Atalhos</span>
        </button>

        <NotificationBanner />

        <span className="w-px h-5 bg-app-line mx-1" aria-hidden="true" />

        <div className="hidden sm:flex items-center gap-2">
          <span className="w-[22px] h-[22px] grid place-items-center border border-app-line bg-app-panel text-app-ink-400 font-mono text-[9.5px] rounded-sm" aria-hidden="true">
            {initials}
          </span>
          <span className="hidden xl:inline text-[12px] text-app-ink-400 max-w-[140px] truncate">
            {user?.username}
          </span>
        </div>

        {isAdmin() && (
          <button
            onClick={onShowAdmin}
            className="btn btn-ghost"
            title="Painel Admin"
            aria-label="Painel Admin"
          >
            <Shield size={14} />
            <span className="hidden lg:inline">Admin</span>
          </button>
        )}

        <button
          onClick={() => useEmailStore.getState().toggleTheme()}
          className="btn btn-ghost text-[11px] px-2.5 h-7 rounded-sm flex items-center gap-1.5 transition-colors ${
            useEmailStore.getState().theme === 'dark'
              ? 'bg-app-bg text-app-accent hover:text-app-ink-text'
              : 'text-app-ink-500 hover:text-app-ink-text hover:bg-app-hover'
          }"
          title={useEmailStore.getState().theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}
          aria-label={useEmailStore.getState().theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}
        >
          {useEmailStore.getState().theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
          <span className="hidden sm:inline">Tema</span>
        </button>

        <button
          onClick={() => useAuthStore.getState().logout()}
          className="btn btn-ghost text-[12px]"
          title="Encerrar sessão"
        >
          Sair
        </button>
      </div>
    </header>
  );
}
