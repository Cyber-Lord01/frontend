import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { usePathname } from 'expo-router';
import { trendApi, getAuthToken, extractArray } from '../api/trendApi';
import { useUserContext } from './UserContext';

const TREND_SUPPORT_LOGO = require('../../assets/images/trend-beauty-logo.jpg');
const CONVERSATIONS_STORAGE_KEY = '@trend_conversations_v2';
const MESSAGES_STORAGE_KEY = '@trend_messages_v2';

export type MessageType = 'text' | 'image' | 'serviceCard' | 'photosAlbum' | 'dateDivider';

export interface ServiceCardData {
  title: string;
  image: any;
  duration: string;
  rating: string;
  reviewsCount: string;
  price: string;
  originalPrice?: string;
  discountText?: string;
}

export interface PhotosAlbumData {
  title: string;
  photos: any[];
}

export interface MessageItem {
  id: string;
  type: MessageType;
  text?: string;
  image?: any;
  serviceCard?: ServiceCardData;
  photosAlbum?: PhotosAlbumData;
  sender: 'user' | 'salon' | 'system';
  time: string;
}

export interface MessageConversation {
  id: string;
  name: string;
  avatar: any;
  lastMessage: string;
  time: string;
  unreadCount: number;
  salonId?: string;
  isSupport?: boolean;
}

const DEFAULT_CONVERSATIONS: MessageConversation[] = [];

const DEFAULT_MESSAGES: Record<string, MessageItem[]> = {};

interface MessagesContextType {
  conversations: MessageConversation[];
  getConversation: (id: string) => MessageConversation | undefined;
  getMessages: (conversationId: string) => MessageItem[];
  sendMessage: (
    conversationId: string,
    message: {
      text?: string;
      image?: any;
      serviceCard?: ServiceCardData;
      photosAlbum?: PhotosAlbumData;
      type?: MessageType;
      sender?: 'user' | 'salon';
    }
  ) => Promise<void>;
  markAsRead: (conversationId: string) => Promise<void>;
  fetchMessages: (conversationId: string) => Promise<void>;
  startOrGetConversation: (salon: {
    id: string;
    name: string;
    avatar?: any;
    salonId?: string;
  }) => string;
  totalUnreadCount: number;
}

const MessagesContext = createContext<MessagesContextType | undefined>(undefined);

const formatCurrentTime = () => {
  const now = new Date();
  const hours = now.getHours().toString().padStart(2, '0');
  const mins = now.getMinutes().toString().padStart(2, '0');
  return `${hours}:${mins}`;
};

const parseUtcDate = (raw?: string | number | null): Date => {
  if (typeof raw === 'number') {
    return new Date(raw > 1e12 ? raw : raw * 1000);
  }
  const s = String(raw || '').trim();
  if (!s) return new Date();
  const normalized =
    /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(s) && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(s)
      ? `${s.replace(' ', 'T')}Z`
      : s;
  const d = new Date(normalized);
  return Number.isFinite(d.getTime()) ? d : new Date();
};

const formatServerTime = (raw?: string | number | null): string => {
  if (!raw) return formatCurrentTime();
  return parseUtcDate(raw).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
};

const showIncomingMessageNotification = (senderName: string, preview: string) => {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return;
  if (Notification.permission !== 'granted') return;
  const title = senderName ? `New message from ${senderName}` : 'New message on TREND';
  const body = (preview || 'You have a new message.').slice(0, 140);
  try {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready
        .then((reg) =>
          reg.showNotification(title, {
            body,
            icon: '/icon-192.png',
            badge: '/badge-96.png',
            tag: `trend-msg-${Date.now()}`,
            data: { url: '/home/messages', type: 'message' },
          })
        )
        .catch(() => {
          try {
            new Notification(title, { body, icon: '/icon-192.png' });
          } catch {}
        });
      return;
    }
    new Notification(title, { body, icon: '/icon-192.png' });
  } catch {
    // non-fatal
  }
};

export const MessagesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profileData } = useUserContext();
  const pathname = usePathname();
  const isMessagesTab = Boolean(pathname && pathname.toLowerCase().includes('/messages'));
  const [conversations, setConversations] = useState<MessageConversation[]>(DEFAULT_CONVERSATIONS);
  const [messagesMap, setMessagesMap] = useState<Record<string, MessageItem[]>>(DEFAULT_MESSAGES);
  const [isLoaded, setIsLoaded] = useState(false);
  const prevUnreadTotalRef = useRef<number>(-1);

  // Load persisted conversations and messages and re-hydrate when auth changes or Messages tab opens
  useEffect(() => {
    const loadStorage = async () => {
      try {
        const token = await getAuthToken();
        if (!token) {
          setConversations([]);
          setMessagesMap({});
          prevUnreadTotalRef.current = -1;
          return;
        }
        const res = await trendApi.conversations.list();
        if (res.ok && res.data) {
          const remoteRows = extractArray<any>(res.data, ['conversations']);
          if (remoteRows.length > 0) {
            const mapped: MessageConversation[] = remoteRows.map((c: any, idx: number) => ({
              id: String(c.user_id || c.peer || c.partner_id || c.id || `remote_${idx}`),
              name:
                c.role === 'support' || c.peer === 'trend_support'
                  ? 'TREND Support'
                  : c.name || c.partner_name || c.business_name || 'Salon Specialist',
              avatar:
                c.role === 'support' || c.peer === 'trend_support'
                  ? TREND_SUPPORT_LOGO
                  : c.image || c.avatar || null,
              lastMessage: c.last_message || c.lastMessage || '',
              time: formatServerTime(c.last_at || c.last_message_at || c.updated_at),
              unreadCount: Number(c.unread ?? c.unread_count ?? c.unreadCount ?? 0),
              salonId: String(c.business_id || c.user_id || c.id || ''),
              isSupport: c.role === 'support' || c.peer === 'trend_support',
            }));
            prevUnreadTotalRef.current = mapped.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
            setConversations(mapped);
            AsyncStorage.setItem(CONVERSATIONS_STORAGE_KEY, JSON.stringify(mapped)).catch(
              () => {}
            );
          } else {
            prevUnreadTotalRef.current = 0;
            setConversations([]);
            AsyncStorage.setItem(CONVERSATIONS_STORAGE_KEY, '[]').catch(() => {});
          }
        }
      } catch (e) {
        console.warn('Failed to load message store from AsyncStorage:', e);
      } finally {
        setIsLoaded(true);
      }
    };
    loadStorage();
    const timer = setInterval(async () => {
      try {
        const token = await getAuthToken();
        if (!token) return;
        const res = await trendApi.conversations.list();
        if (!res.ok || !res.data) return;
        const remoteRows = extractArray<any>(res.data, ['conversations']);
        if (remoteRows.length === 0) return;
        const mapped: MessageConversation[] = remoteRows.map((c: any, idx: number) => ({
          id: String(c.user_id || c.peer || c.partner_id || c.id || `remote_${idx}`),
          name:
            c.role === 'support' || c.peer === 'trend_support'
              ? 'TREND Support'
              : c.name || c.partner_name || c.business_name || 'Salon Specialist',
          avatar:
            c.role === 'support' || c.peer === 'trend_support'
              ? TREND_SUPPORT_LOGO
              : c.image || c.avatar || null,
          lastMessage: c.last_message || c.lastMessage || '',
          time: formatServerTime(c.last_at || c.last_message_at || c.updated_at),
          unreadCount: Number(c.unread ?? c.unread_count ?? c.unreadCount ?? 0),
          salonId: String(c.business_id || c.user_id || c.id || ''),
          isSupport: c.role === 'support' || c.peer === 'trend_support',
        }));
        const nextUnreadTotal = mapped.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
        if (prevUnreadTotalRef.current >= 0 && nextUnreadTotal > prevUnreadTotalRef.current) {
          const newest = mapped.find((c) => c.unreadCount > 0) || mapped[0];
          if (newest) {
            showIncomingMessageNotification(newest.name, newest.lastMessage);
          }
        }
        prevUnreadTotalRef.current = nextUnreadTotal;
        setConversations(mapped);
      } catch {
        // Non-fatal background sync
      }
    }, 8000);
    return () => clearInterval(timer);
  }, [profileData?.isLoggedIn, isMessagesTab]);

  // Persist state updates
  const saveState = useCallback(
    async (
      updatedConvs: MessageConversation[],
      updatedMsgs: Record<string, MessageItem[]>
    ) => {
      setConversations(updatedConvs);
      setMessagesMap(updatedMsgs);
      try {
        await AsyncStorage.setItem(CONVERSATIONS_STORAGE_KEY, JSON.stringify(updatedConvs));
        await AsyncStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify(updatedMsgs));
      } catch (e) {
        console.warn('Failed to persist messages to AsyncStorage:', e);
      }
    },
    []
  );

  const getConversation = useCallback(
    (id: string) => {
      if (!id) return undefined;
      const normalizedId = id === '1' ? 'c1' : id === '2' ? 'c2' : id;
      return (
        conversations.find((c) => c.id === normalizedId) ||
        conversations.find((c) => c.salonId === normalizedId) ||
        conversations.find((c) => c.id === id) ||
        conversations.find((c) => c.salonId === id)
      );
    },
    [conversations]
  );

  const getMessages = useCallback(
    (conversationId: string) => {
      const conv = getConversation(conversationId);
      const actualId = conv ? conv.id : conversationId;
      return messagesMap[actualId] || [];
    },
    [getConversation, messagesMap]
  );

  const markAsRead = useCallback(
    async (conversationId: string) => {
      const conv = getConversation(conversationId);
      const targetId = conv ? conv.id : conversationId;
      let changed = false;
      const updated = conversations.map((c) => {
        if ((c.id === targetId || c.salonId === targetId) && c.unreadCount > 0) {
          changed = true;
          return { ...c, unreadCount: 0 };
        }
        return c;
      });
      if (changed) {
        await saveState(updated, messagesMap);
      }
    },
    [conversations, getConversation, messagesMap, saveState]
  );

  const startOrGetConversation = useCallback(
    (salon: { id: string; name: string; avatar?: any; salonId?: string }): string => {
      const existing = getConversation(salon.id) || (salon.salonId ? getConversation(salon.salonId) : undefined);
      if (existing) {
        return existing.id;
      }

      const newId = salon.id || `c_${Date.now()}`;
      const newConversation: MessageConversation = {
        id: newId,
        name: salon.name,
        avatar: salon.avatar || null,
        lastMessage: 'Conversation started',
        time: formatCurrentTime(),
        unreadCount: 0,
        salonId: salon.id,
      };

      const newConvs = [newConversation, ...conversations];
      const newMsgs = {
        ...messagesMap,
        [newId]: [],
      };

      saveState(newConvs, newMsgs);
      return newId;
    },
    [conversations, getConversation, messagesMap, saveState]
  );

  const sendMessage = useCallback(
    async (
      conversationId: string,
      message: {
        text?: string;
        image?: any;
        serviceCard?: ServiceCardData;
        photosAlbum?: PhotosAlbumData;
        type?: MessageType;
        sender?: 'user' | 'salon';
      }
    ) => {
      const conv = getConversation(conversationId);
      const actualConvId = conv ? conv.id : conversationId;
      const timeStr = formatCurrentTime();
      const newMessage: MessageItem = {
        id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        type: message.type || (message.image ? 'image' : 'text'),
        text: message.text,
        image: message.image,
        serviceCard: message.serviceCard,
        photosAlbum: message.photosAlbum,
        sender: message.sender || 'user',
        time: timeStr,
      };

      const existingMessages = messagesMap[actualConvId] || [];
      const updatedMessagesForThread = [...existingMessages, newMessage];
      const updatedMsgs = {
        ...messagesMap,
        [actualConvId]: updatedMessagesForThread,
      };

      // Determine last message text preview
      let previewText = message.text || '';
      if (message.image) previewText = '📷 Photo';
      if (message.serviceCard) previewText = `💼 Service: ${message.serviceCard.title}`;
      if (message.photosAlbum) previewText = `🖼️ ${message.photosAlbum.title}`;

      // Update conversations list (move active chat to top)
      let targetConv = conv;

      let updatedConvs: MessageConversation[];
      if (targetConv) {
        const remaining = conversations.filter((c) => c.id !== targetConv!.id);
        const updatedTarget: MessageConversation = {
          ...targetConv,
          lastMessage: previewText,
          time: timeStr,
          unreadCount: message.sender === 'salon' ? targetConv.unreadCount + 1 : 0,
        };
        updatedConvs = [updatedTarget, ...remaining];
      } else {
        // Fallback create conversation if not exists
        const newConv: MessageConversation = {
          id: actualConvId,
          name: 'Salon Specialist',
          avatar: null,
          lastMessage: previewText,
          time: timeStr,
          unreadCount: 0,
          salonId: actualConvId,
        };
        updatedConvs = [newConv, ...conversations];
      }

      await saveState(updatedConvs, updatedMsgs);

      let sentToBackend = false;
      if (message.sender !== 'salon') {
        try {
          const token = await getAuthToken();
          if (token) {
            let mediaUrl = '';
            const rawImageUri =
              typeof message.image === 'string'
                ? message.image
                : typeof message.image?.uri === 'string'
                ? message.image.uri
                : '';
            if (rawImageUri.length > 0) {
              const up = await trendApi.uploads.uploadMedia(rawImageUri, 'chat_media.jpg');
              mediaUrl = up.data?.url || up.data?.secure_url || '';
            }
            const sendRes = await trendApi.messages.send({
              to: actualConvId,
              body: message.text || '',
              media_url: mediaUrl,
            });
            if (sendRes.ok) {
              sentToBackend = true;
              fetchMessages(actualConvId).catch(() => {});
            }
          }
        } catch {
          // Fallback to local behavior when offline
        }
      }

      if (!sentToBackend) {
        // Do not fabricate fake salon auto-replies; offline messages stay local until synced.
      }
    },
    [conversations, getConversation, messagesMap, saveState]
  );

  const cachedUserIdRef = React.useRef<string | null>(null);

  const fetchMessages = useCallback(async (conversationId: string) => {
    if (!conversationId || (conversationId.startsWith('c') && conversationId.length <= 3)) return;
    try {
      const token = await getAuthToken();
      if (!token) return;
      if (!cachedUserIdRef.current) {
        const meRes = await trendApi.auth.me().catch(() => null);
        const meId = meRes?.ok ? String(meRes.data?.id || meRes.data?.user?.id || '') : '';
        if (meId) cachedUserIdRef.current = meId;
      }
      const res = await trendApi.messages.list(conversationId);
      if (!res.ok || !res.data) return;
      const rows = extractArray<any>(res.data, ['messages']);
      const myId = cachedUserIdRef.current;
      const mapped: MessageItem[] = rows.map((m: any, idx: number) => {
        const hasMedia = typeof m.media_url === 'string' && m.media_url.trim().length > 0;
        const rawBody = typeof m.body === 'string' ? m.body.trim() : '';
        const cleanCaption =
          hasMedia && (rawBody === 'Photo' || rawBody === '📷 Photo') ? '' : rawBody;
        const isMe = myId
          ? String(m.sender_id || '') === myId
          : String(m.sender_id || '') !== String(conversationId);
        return {
          id: String(m.id || `msg_${idx}`),
          type: hasMedia ? 'image' : 'text',
          text: cleanCaption || undefined,
          image: hasMedia ? { uri: m.media_url.trim() } : undefined,
          sender: isMe ? 'user' : 'salon',
          time: formatServerTime(m.created_at),
        };
      });
      setMessagesMap((prev) => {
        const next = { ...prev, [conversationId]: mapped };
        AsyncStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
        return next;
      });
    } catch {
      // Offline fallback
    }
  }, []);

  const totalUnreadCount = useMemo(() => {
    return conversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0);
  }, [conversations]);

  const value = {
    conversations,
    getConversation,
    getMessages,
    sendMessage,
    markAsRead,
    fetchMessages,
    startOrGetConversation,
    totalUnreadCount,
  };

  return <MessagesContext.Provider value={value}>{children}</MessagesContext.Provider>;
};

export const useMessagesContext = () => {
  const context = useContext(MessagesContext);
  if (!context) {
    throw new Error('useMessagesContext must be used within a MessagesProvider');
  }
  return context;
};

export default MessagesContext;
