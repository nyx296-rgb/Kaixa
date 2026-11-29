import React, { useEffect, useState } from 'react';
import ThreePaneLayout from './components/Layout/ThreePaneLayout';
import Sidebar from './components/Sidebar/Sidebar';
import EmailList from './components/EmailList/EmailList';
import EmailViewer from './components/EmailViewer/EmailViewer';
import ImportPanel from './components/Import/ImportPanel';
import MailboxManagerModal from './components/Toolbar/MailboxManagerModal';
import TagManagerModal from './components/Toolbar/TagManagerModal';
import ParseErrorReportModal from './components/Toolbar/ParseErrorReportModal';
import LoginPage from './components/Auth/LoginPage';
import AdminPanel from './components/Auth/AdminPanel';
import { useEmailStore } from './store/emailStore';
import { useAuthStore } from './store/authStore';
import { Keyboard, X } from '@phosphor-icons/react';
import BetaBanner from './components/Layout/BetaBanner';
import BugReportModal from './components/Layout/BugReportModal';
import LGPDBanner from './components/Layout/LGPDBanner';
import Header from './components/Layout/Header';
import StatusBar from './components/Layout/StatusBar';

export default function App() {
  const { user, isLoading, loadFromStorage, isSuperadmin } = useAuthStore();
  const [modals, setModals] = useState({ admin: false, shortcuts: false, bugReport: false });
  const mainView = useEmailStore((s) => s.mainView);
  const setMainView = useEmailStore((s) => s.setMainView);
  const showManagerModal = useEmailStore((s) => s.showManagerModal);
  const showTagManagerModal = useEmailStore((s) => s.showTagManagerModal);
  const emails = useEmailStore((s) => s.emails);
  const selectedEmailId = useEmailStore((s) => s.selectedEmailId);
  const selectEmail = useEmailStore((s) => s.selectEmail);

  useEffect(() => {
    loadFromStorage();
  }, []);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+K / Cmd+K: focus global search (works even inside inputs)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const searchInput = document.getElementById('global-search');
        if (searchInput) {
          searchInput.focus();
          (searchInput as HTMLInputElement).select();
        }
        return;
      }

      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
        return;
      }
      switch (e.key.toLowerCase()) {
        case 'j': {
          e.preventDefault();
          if (emails.length === 0) return;
          if (!selectedEmailId) { selectEmail(emails[0].id); return; }
          const idx = emails.findIndex(em => em.id === selectedEmailId);
          if (idx !== -1 && idx < emails.length - 1) {
            selectEmail(emails[idx + 1].id);
            document.getElementById(`email-row-${emails[idx + 1].id}`)?.scrollIntoView({ block: 'nearest' });
          }
          break;
        }
        case 'k': {
          e.preventDefault();
          if (emails.length === 0) return;
          if (!selectedEmailId) { selectEmail(emails[emails.length - 1].id); return; }
          const idx = emails.findIndex(em => em.id === selectedEmailId);
          if (idx > 0) {
            selectEmail(emails[idx - 1].id);
            document.getElementById(`email-row-${emails[idx - 1].id}`)?.scrollIntoView({ block: 'nearest' });
          }
          break;
        }
        case 'o': {
          e.preventDefault();
          setMainView('import');
          break;
        }
        case 'p': {
          e.preventDefault();
          if (selectedEmailId) useEmailStore.getState().exportSelectedPdf();
          break;
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [emails, selectedEmailId, selectEmail, setMainView]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-app-bg">
        <div className="skeleton w-[200px] h-5" />
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <LoginPage />
        <LGPDBanner />
      </>
    );
  }

  return (
    <>
      {!isSuperadmin() && <BetaBanner onReportBug={() => setModals({...modals, bugReport: true})} />}
      <LGPDBanner />

      <div className="flex flex-col h-screen overflow-hidden">
        {/* Header */}
        <Header
          onShowAdmin={() => setModals({...modals, admin: true})}
          onShowShortcuts={() => setModals({...modals, shortcuts: true})}
        />

        {/* Main content */}
        <div className="flex-1 min-h-0 overflow-hidden">
          {mainView === 'import' ? (
            <ImportPanel />
          ) : (
            <ThreePaneLayout
              sidebar={<Sidebar />}
              emailList={<EmailList />}
              emailViewer={<EmailViewer />}
            />
          )}
        </div>

        <StatusBar />
      </div>

      {/* Import is rendered as main view */}
      {showManagerModal && <MailboxManagerModal />}
      {showTagManagerModal && <TagManagerModal />}
      <ParseErrorReportModal />
      {modals.bugReport && <BugReportModal onClose={() => setModals({...modals, bugReport: false})} />}
      {modals.admin && <AdminPanel onClose={() => setModals({...modals, admin: false})} />}

      {/* Shortcuts Modal */}
      {modals.shortcuts && (
        <div className="attachment-modal-overlay flex items-center justify-center p-4">
          <div className="bg-app-bg border border-app-line rounded-md shadow-2xl w-full max-w-md overflow-hidden animate-scaleIn">
            <div className="px-5 py-4 border-b border-app-line flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Keyboard size={18} className="text-app-accent" />
                <h2 className="text-sm font-semibold text-app-ink-text">Atalhos de teclado</h2>
              </div>
              <button
                onClick={() => setModals({...modals, shortcuts: false})}
                className="p-1 rounded-sm text-app-ink-500 hover:bg-app-hover hover:text-app-ink-text transition-colors"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 space-y-4 bg-app-bg">
              {[
                ['Busca global', 'Ctrl + K'],
                ['Próximo e-mail', 'J'],
                ['E-mail anterior', 'K'],
                ['Abrir Mailbox', 'O'],
                ['Exportar PDF', 'P'],
                ['Zoom +', 'Ctrl +'],
                ['Zoom −', 'Ctrl −'],
                ['Zoom 100%', 'Ctrl 0'],
              ].map(([label, key]) => (
                <div key={key} className="flex items-center justify-between">
                  <span className="text-sm text-app-ink-400">{label}</span>
                  <kbd className="kbd">{key}</kbd>
                </div>
              ))}
            </div>
            <div className="px-5 py-3 border-t border-app-line bg-app-panel flex justify-end">
              <button onClick={() => setModals({...modals, shortcuts: false})} className="btn btn-primary">
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
