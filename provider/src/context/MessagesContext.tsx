import React, { createContext, useContext, useState, useMemo, useCallback, useEffect } from 'react';
import {
  Conversation,
  DEV_SAMPLE_CONVERSATIONS,
  SAMPLE_SEED_CONVERSATIONS,
} from '../constants/messages.config';
import { useStaffStore } from './StaffContext';
import { loadFromStorage, saveToStorage, STORAGE_KEYS } from '../utils/providerStorage';
import { trendApi, getAuthToken, extractArray } from '../api/trendApi';
import { notifyProviderAlert } from '../utils/providerAlerts';

export interface MessagesContextType {
  conversations: Conversation[];
  totalUnreadCount: number;
  markConversationRead: (id: string) => void;
  getConversationForStaff: (staffId: string) => Conversation | undefined;
  startConversation: (staffId: string) => string;
  updateLastMessage: (convIdOrStaffId: string, preview: string, time?: string) => void;
}

const MessagesContext = createContext<MessagesContextType | undefined>(undefined);

export const MessagesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { staff } = useStaffStore();

  const [conversations, setConversations] = useState<Conversation[]>(() => {
    if (!DEV_SAMPLE_CONVERSATIONS) {
      return [];
    }
    return SAMPLE_SEED_CONVERSATIONS;
  });

  // Hydrate conversations from storage and live backend + background sync
  useEffect(() => {
    let isMounted = true;
    const syncRemote = async () => {
      try {
        const token = await getAuthToken('business');
        if (!token || !isMounted) return;
        const res = await trendApi.conversations.list('business');
        if (!res.ok || !res.data || !isMounted) return;
        const rows = extractArray<any>(res.data, ['conversations']);
        if (rows.length === 0) return;

        const parseUtcTimestamp = (raw: any): Date => {
          const s = String(raw || '').trim();
          if (!s) return new Date();
          const normalized =
            /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(s) && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(s)
              ? `${s.replace(' ', 'T')}Z`
              : s;
          const d = new Date(normalized);
          return Number.isFinite(d.getTime()) ? d : new Date();
        };

        const mapped: Conversation[] = rows.map((c: any, idx: number) => ({
          id: String(c.user_id || c.peer || c.id || `remote_conv_${idx}`),
          staffId: String(c.user_id || c.peer || c.partner_id || c.id || `remote_${idx}`),
          lastMessagePreview: c.last_message || c.lastMessage || '',
          lastMessageTime:
            c.last_at || c.last_message_at || c.updated_at
              ? parseUtcTimestamp(c.last_at || c.last_message_at || c.updated_at).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'Just now',
          unreadCount: Number(c.unread ?? c.unread_count ?? c.unreadCount ?? 0),
          kind: c.role === 'staff' ? 'Staff' : undefined,
          ...(c.name ? { partnerName: c.name } : {}),
          ...(c.role ? { partnerRole: c.role } : {}),
          ...(c.image ? { partnerImage: c.image } : {}),
        }));

        let prevUnreadTotal = -1;
        setConversations((prev) => {
          prevUnreadTotal = prev.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
          const ids = new Set(mapped.map((m) => m.id));
          return [...mapped, ...prev.filter((p) => !ids.has(p.id))];
        });
        const nextUnreadTotal = mapped.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
        if (prevUnreadTotal >= 0 && nextUnreadTotal > prevUnreadTotal) {
          const newest = mapped.find((c) => c.unreadCount > 0) || mapped[0];
          const senderLabel = (newest as any)?.partnerName;
          notifyProviderAlert({
            title: senderLabel ? `Message from ${senderLabel}` : 'New Message on TREND',
            body: newest?.lastMessagePreview || 'You have a new message.',
            kind: 'message',
          });
        }
      } catch {
        // Keep local conversations intact
      }
    };

    const hydrate = async () => {
      const saved = await loadFromStorage<Conversation[] | null>(
        STORAGE_KEYS.PROVIDER_CONVERSATIONS,
        null
      );
      if (isMounted && saved && saved.length > 0) {
        setConversations(saved);
      }
      await syncRemote();
    };
    hydrate();
    const timer = setInterval(() => {
      syncRemote();
    }, 8000);
    return () => {
      isMounted = false;
      clearInterval(timer);
    };
  }, []);

  // Persist conversations
  useEffect(() => {
    saveToStorage(STORAGE_KEYS.PROVIDER_CONVERSATIONS, conversations);
  }, [conversations]);

  const markConversationRead = useCallback((id: string) => {
    setConversations((prev) =>
      prev.map((conv) => (conv.id === id ? { ...conv, unreadCount: 0 } : conv))
    );
  }, []);

  const getConversationForStaff = useCallback(
    (staffId: string) => {
      return conversations.find((conv) => conv.staffId === staffId);
    },
    [conversations]
  );

  const startConversation = useCallback(
    (staffId: string) => {
      const existing = conversations.find((conv) => conv.staffId === staffId);
      if (existing) {
        return existing.id;
      }
      const newId = `conv_${Date.now()}`;
      const newConv: Conversation = {
        id: newId,
        staffId,
        lastMessagePreview: 'Started a new conversation',
        lastMessageTime: '12:11',
        unreadCount: 0,
        kind: 'Staff',
      };
      setConversations((prev) => [newConv, ...prev]);
      return newId;
    },
    [conversations]
  );

  const updateLastMessage = useCallback((convIdOrStaffId: string, preview: string, time?: string) => {
    const formattedTime = time || 'Just now';
    setConversations((prev) =>
      prev.map((conv) => {
        if (conv.id === convIdOrStaffId || conv.staffId === convIdOrStaffId) {
          return {
            ...conv,
            lastMessagePreview: preview,
            lastMessageTime: formattedTime,
          };
        }
        return conv;
      })
    );
  }, []);

  const totalUnreadCount = useMemo(
    () => conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0),
    [conversations]
  );

  const value = useMemo(
    () => ({
      conversations,
      totalUnreadCount,
      markConversationRead,
      getConversationForStaff,
      startConversation,
      updateLastMessage,
    }),
    [conversations, totalUnreadCount, markConversationRead, getConversationForStaff, startConversation, updateLastMessage]
  );

  return <MessagesContext.Provider value={value}>{children}</MessagesContext.Provider>;
};

export function useMessagesStore(): MessagesContextType {
  const context = useContext(MessagesContext);
  if (!context) {
    throw new Error('useMessagesStore must be used within a MessagesProvider');
  }
  return context;
}

export function useUnreadMessagesCount(): number {
  const context = useContext(MessagesContext);
  return context?.totalUnreadCount ?? 0;
}

export default MessagesContext;
