import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  MessageSquare,
  PanelRightClose,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { AiConversationSummary } from '../../types/marketplace';

interface AiConversationDrawerProps {
  open: boolean;
  isEn: boolean;
  variant?: 'overlay' | 'sidebar';
  conversations: AiConversationSummary[];
  loading: boolean;
  activeConversationId: string | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelect: (id: string) => void;
  onNewConversation: () => void;
  onRename: (id: string, title: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onClose: () => void;
}

export function AiConversationDrawer({
  open,
  isEn,
  variant = 'overlay',
  conversations,
  loading,
  activeConversationId,
  searchQuery,
  onSearchChange,
  onSelect,
  onNewConversation,
  onRename,
  onDelete,
  onClose,
}: AiConversationDrawerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setEditingId(null);
      setConfirmDeleteId(null);
    }
  }, [open]);

  const isSidebar = variant === 'sidebar';

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(isEn ? 'en-US' : 'ar-SA', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso));
    } catch {
      return '';
    }
  };

  const commitRename = async (id: string) => {
    const trimmed = editTitle.trim();
    if (!trimmed) {
      setEditingId(null);
      return;
    }
    setBusyId(id);
    try {
      await onRename(id, trimmed);
      setEditingId(null);
    } finally {
      setBusyId(null);
    }
  };

  const commitDelete = async (id: string) => {
    setBusyId(id);
    try {
      await onDelete(id);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  const innerContent = (
    <div
      data-testid="ai-history-drawer"
      className={
        isSidebar
          ? 'w-[256px] h-full flex flex-col bg-[#F3E8D3]/75 dark:bg-[#2A1E12]'
          : 'w-full h-full flex flex-col bg-[#F3E8D3] dark:bg-[#2A1E12]'
      }
    >
      {/* Drawer / Sidebar Header */}
      <div className="shrink-0 flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-[#E7E2DB] dark:border-[#4A3420] bg-[#F3E8D3]/75 dark:bg-[#2A1E12]">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquare size={15} className="text-[#1A140D] dark:text-[#C79A54] shrink-0" aria-hidden="true" />
          <h3 className="font-display text-[13px] font-extrabold text-[#1A140D] dark:text-[#F5EFE4] truncate">
            {isEn ? 'Conversation history' : 'سجل المحادثات'}
          </h3>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              onNewConversation();
              if (!isSidebar) onClose();
            }}
            data-testid="ai-history-new"
            className="h-7 px-2.5 rounded-lg bg-[#3D2E20] text-white text-[11px] font-bold inline-flex items-center gap-1 hover:bg-[#2F2418] transition-colors cursor-pointer"
          >
            <Plus size={13} aria-hidden="true" />
            <span>{isEn ? 'New' : 'جديدة'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={isSidebar ? (isEn ? 'Collapse sidebar' : 'طي الشريط الجانبي') : isEn ? 'Close history' : 'إغلاق السجل'}
            title={isSidebar ? (isEn ? 'Collapse sidebar' : 'طي السجل') : isEn ? 'Close' : 'إغلاق'}
            className="w-7 h-7 rounded-lg text-[#1A140D] dark:text-[#C79A54] hover:bg-[#E4D1AB] dark:hover:bg-[#2A1E12] flex items-center justify-center cursor-pointer transition-colors"
          >
            {isSidebar ? (
              <PanelRightClose size={15} aria-hidden="true" />
            ) : (
              <X size={15} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="shrink-0 px-3.5 py-2 border-b border-[#E7E2DB]/70 dark:border-[#4A3420]/70">
        <div className="relative flex items-center">
          <Search
            size={14}
            className="absolute start-3 text-[#1A140D] dark:text-[#C79A54] pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            data-testid="ai-history-search"
            placeholder={isEn ? 'Search conversations...' : 'ابحث في المحادثات...'}
            aria-label={isEn ? 'Search conversations' : 'ابحث في المحادثات'}
            className="w-full rounded-xl border border-[#E7E2DB] dark:border-[#4A3420] bg-white dark:bg-[#2A1E12] ps-8 pe-3 py-1.5 text-xs text-[#1A140D] dark:text-[#F5EFE4] placeholder:text-[#5C5348] focus:outline-none focus:border-[#C79A54]"
          />
        </div>
      </div>

      {/* List */}
      <div className="flex-1 min-h-0 overflow-y-auto souq-thin-scrollbar px-3.5 py-2.5 space-y-2">
        {loading ? (
          <div className="space-y-2 py-2">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-14 rounded-xl bg-[#F3E8D3]/80 dark:bg-[#2A1E12] animate-pulse"
              />
            ))}
          </div>
        ) : conversations.length === 0 ? (
          <div className="py-10 text-center space-y-1.5">
            <p className="text-xs font-semibold text-[#1A140D] dark:text-[#C79A54]">
              {searchQuery.trim()
                ? isEn
                  ? 'No matching conversations found.'
                  : 'لا توجد محادثات مطابقة للبحث.'
                : isEn
                ? 'No saved conversations yet.'
                : 'لا توجد محادثات محفوظة بعد.'}
            </p>
            <p className="text-[11px] text-[#1A140D] dark:text-[#C79A54]">
              {isEn
                ? 'Start a message and it will be saved here automatically.'
                : 'ابدأ أي محادثة وسيتم حفظها هنا تلقائياً لخصوصيتك.'}
            </p>
          </div>
        ) : (
          conversations.map((conv) => {
            const isActive = conv.id === activeConversationId;
            const isEditing = editingId === conv.id;
            const isConfirmingDelete = confirmDeleteId === conv.id;
            const isBusy = busyId === conv.id;

            return (
              <div
                key={conv.id}
                data-testid={`ai-history-item-${conv.id}`}
                className={`rounded-xl border p-2.5 transition-colors ${
                  isActive
                    ? 'border-[#E7E2DB] bg-[#F3E8D3]/70 dark:bg-[#2A1E12]'
                    : 'border-[#E7E2DB] dark:border-[#4A3420] bg-white dark:bg-[#2A1E12] hover:border-[#E4D1AB]/70'
                }`}
              >
                {isEditing ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void commitRename(conv.id);
                        } else if (e.key === 'Escape') {
                          setEditingId(null);
                        }
                      }}
                      autoFocus
                      maxLength={80}
                      data-testid="ai-history-rename-input"
                      className="flex-1 min-w-0 rounded-lg border border-[#E7E2DB] bg-white dark:bg-[#2A1E12] px-2 py-1 text-xs text-[#1A140D] dark:text-[#F5EFE4] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void commitRename(conv.id)}
                      aria-label={isEn ? 'Save title' : 'حفظ العنوان'}
                      className="w-7 h-7 rounded-lg bg-[#3D2E20] text-white flex items-center justify-center cursor-pointer"
                    >
                      <Check size={13} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      aria-label={isEn ? 'Cancel rename' : 'إلغاء التعديل'}
                      className="w-7 h-7 rounded-lg text-[#1A140D] hover:bg-[#E4D1AB] dark:hover:bg-[#2A1E12] flex items-center justify-center cursor-pointer"
                    >
                      <X size={13} aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(conv.id);
                        if (!isSidebar) onClose();
                      }}
                      className="flex-1 min-w-0 text-start cursor-pointer"
                    >
                      <p className="font-display text-[12.5px] font-bold text-[#1A140D] dark:text-[#F5EFE4] truncate">
                        {conv.title}
                      </p>
                      {conv.lastMessagePreview && (
                        <p className="mt-0.5 text-[11px] text-[#1A140D] dark:text-[#C79A54] truncate">
                          {conv.lastMessagePreview.replace(/[*_`#>]+/g, '').trim()}
                        </p>
                      )}
                      <div className="mt-1 flex items-center gap-2 text-[10px] text-[#1A140D] dark:text-[#C79A54]">
                        <span>{formatDate(conv.updatedAt)}</span>
                        <span>·</span>
                        <span>
                          {isEn
                            ? `${conv.messageCount} msgs`
                            : `${conv.messageCount} رسالة`}
                        </span>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      {isConfirmingDelete ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void commitDelete(conv.id)}
                            data-testid={`ai-history-confirm-delete-${conv.id}`}
                            className="px-2 py-1 rounded-md bg-red-600 text-white text-[10.5px] font-bold hover:bg-red-700 cursor-pointer"
                          >
                            {isEn ? 'Delete' : 'تأكيد'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1.5 py-1 rounded-md text-[10.5px] text-[#1A140D] dark:text-[#C79A54] hover:bg-[#E4D1AB] dark:hover:bg-[#2A1E12] cursor-pointer"
                          >
                            {isEn ? 'No' : 'إلغاء'}
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(conv.id);
                              setEditTitle(conv.title);
                              setConfirmDeleteId(null);
                            }}
                            aria-label={isEn ? 'Rename conversation' : 'تغيير اسم المحادثة'}
                            title={isEn ? 'Rename' : 'إعادة التسمية'}
                            data-testid={`ai-history-rename-${conv.id}`}
                            className="w-7 h-7 rounded-lg text-[#1A140D] dark:text-[#C79A54] hover:text-[#1A140D] dark:hover:text-[#E6D9C4] hover:bg-[#F3E8D3] dark:hover:bg-[#2A1E12] flex items-center justify-center cursor-pointer"
                          >
                            <Pencil size={13} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteId(conv.id);
                              setEditingId(null);
                            }}
                            aria-label={isEn ? 'Delete conversation' : 'حذف المحادثة'}
                            title={isEn ? 'Delete' : 'حذف'}
                            data-testid={`ai-history-delete-${conv.id}`}
                            className="w-7 h-7 rounded-lg text-[#1A140D] dark:text-[#C79A54] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 size={13} aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  if (isSidebar) {
    return (
      <AnimatePresence initial={false}>
        {open && (
          <motion.aside
            key="ai-history-sidebar"
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 256, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            aria-label={isEn ? 'Conversation history sidebar' : 'الشريط الجانبي لسجل المحادثات'}
            className="hidden md:flex shrink-0 overflow-hidden border-e border-[#E7E2DB] dark:border-[#4A3420]"
          >
            {innerContent}
          </motion.aside>
        )}
      </AnimatePresence>
    );
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="ai-history-overlay"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-0 z-20"
        >
          {innerContent}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
