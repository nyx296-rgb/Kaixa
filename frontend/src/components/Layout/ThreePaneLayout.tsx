// components/Layout/ThreePaneLayout.tsx
// Three-panel email client layout with draggable resize handles

import React, { useRef, useCallback, useEffect } from 'react';
import { useEmailStore } from '../../store/emailStore';

interface ThreePaneLayoutProps {
  sidebar: React.ReactNode;
  emailList: React.ReactNode;
  emailViewer: React.ReactNode;
}

export default function ThreePaneLayout({ sidebar, emailList, emailViewer }: ThreePaneLayoutProps) {
  const sidebarWidth = useEmailStore((s) => s.sidebarWidth);
  const listWidth = useEmailStore((s) => s.listWidth);
  const setSidebarWidth = useEmailStore((s) => s.setSidebarWidth);
  const setListWidth = useEmailStore((s) => s.setListWidth);
  const mobilePanelView = useEmailStore((s) => s.mobilePanelView);
  const isSidebarOpen = useEmailStore((s) => s.isSidebarOpen);
  const setSidebarOpen = useEmailStore((s) => s.setSidebarOpen);

  const draggingRef = useRef<'sidebar' | 'list' | null>(null);
  const startXRef = useRef(0);
  const startWidthRef = useRef(0);

  const handleMouseDown = useCallback((e: React.MouseEvent, target: 'sidebar' | 'list') => {
    e.preventDefault();
    draggingRef.current = target;
    startXRef.current = e.clientX;
    startWidthRef.current = target === 'sidebar' ? sidebarWidth : listWidth;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  }, [sidebarWidth, listWidth]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!draggingRef.current) return;
      const delta = e.clientX - startXRef.current;
      const newWidth = startWidthRef.current + delta;

      if (draggingRef.current === 'sidebar') {
        setSidebarWidth(newWidth);
      } else {
        setListWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      draggingRef.current = null;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [setSidebarWidth, setListWidth]);

  return (
    <div className="flex h-full w-full overflow-hidden bg-app-bg relative">
      {/* ── Overlay for Mobile/Tablet Sidebar ── */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 lg:hidden transition-opacity"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── Sidebar ── */}
      <div
        className={`
          flex-shrink-0 h-full overflow-hidden border-r border-app-line
          fixed inset-y-0 left-0 z-50 bg-app-bg transition-transform duration-300 shadow-2xl lg:shadow-none
          lg:relative lg:translate-x-0 lg:z-auto
          ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
        style={{ width: `${sidebarWidth}px` }}
      >
        {sidebar}
      </div>

      {/* ── Resize handle: Sidebar ↔ EmailList (Desktop only) ── */}
      <div
        className="resize-handle hidden lg:block"
        onMouseDown={(e) => handleMouseDown(e, 'sidebar')}
      />

      {/* ── Email List ── */}
      <div
        className={`
          flex-shrink-0 h-full overflow-hidden border-r border-app-line
          ${mobilePanelView === 'list' ? 'block w-full md:w-[auto]' : 'hidden md:block'}
        `}
        style={{ width: window.innerWidth < 768 && mobilePanelView === 'list' ? '100%' : `${listWidth}px` }}
      >
        {emailList}
      </div>

      {/* ── Resize handle: EmailList ↔ EmailViewer (Tablet/Desktop only) ── */}
      <div
        className="resize-handle hidden md:block"
        onMouseDown={(e) => handleMouseDown(e, 'list')}
      />

      {/* ── Email Viewer ── */}
      <div 
        className={`
          flex-1 h-full overflow-hidden min-w-[300px]
          ${mobilePanelView === 'viewer' ? 'block w-full' : 'hidden md:block'}
        `}
      >
        {emailViewer}
      </div>
    </div>
  );
}
