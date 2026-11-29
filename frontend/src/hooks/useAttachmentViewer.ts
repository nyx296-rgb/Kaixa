// useAttachmentViewer.ts
import { create } from 'zustand';
import { Attachment } from '../lib/api';

interface AttachmentViewerState {
  isOpen: boolean;
  selectedAttachment: Attachment | null;
  attachmentList: Attachment[];
  openViewer: (attachment: Attachment, list?: Attachment[]) => void;
  closeViewer: () => void;
  navigateTo: (attachment: Attachment) => void;
}

export const useAttachmentViewer = create<AttachmentViewerState>((set) => ({
  isOpen: false,
  selectedAttachment: null,
  attachmentList: [],
  openViewer: (attachment, list = []) =>
    set({ isOpen: true, selectedAttachment: attachment, attachmentList: list }),
  closeViewer: () => set({ isOpen: false, selectedAttachment: null, attachmentList: [] }),
  navigateTo: (attachment) => set({ selectedAttachment: attachment }),
}));

export type { Attachment };
