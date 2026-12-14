import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { trendApi, getAuthToken, extractArray } from '../api/trendApi';
import { useUserContext } from './UserContext';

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

export const MessagesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profileData } = useUserContext();
  const [conversations, setConversations] = useState<MessageConversation[]>(DEFAULT_CONVERSATIONS);
  const [messagesMap, setMessagesMap] = useState<Record<string, MessageItem[]>>(DEFAULT_MESSAGES);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load persisted conversations and messages and re-hydrate when auth changes
  useEffect(() => {
    const loadStorage = async () => {
      try {
        const storedConvs = await AsyncStorage.getItem(CONVERSATIONS_STORAGE_KEY);
        const storedMsgs = await AsyncStorage.getItem(MESSAGES_STORAGE_KEY);

        if (storedConvs) {
          const parsed = JSON.parse(storedConvs);
          const legacyIds = new Set(['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7']);
          const cleaned = Array.isArray(parsed)
            ? parsed.filter((c: any) => !legacyIds.has(String(c?.id || '')))
            : [];
          setConversations(cleaned);
        } else {
          setConversations([]);
        }
        if (storedMsgs) {
          const parsedMsgs = JSON.parse(storedMsgs);
          if (parsedMsgs && typeof parsedMsgs === 'object') {
            delete parsedMsgs.c1;
            delete parsedMsgs.c2;
          }
          setMessagesMap(parsedMsgs || {});
        } else {
          setMessagesMap({});
        }

        const token = await getAuthToken();
        if (token) {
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
                avatar: c.image || c.avatar || null,
                lastMessage: c.last_message || c.lastMessage || '',
                time:
                  c.last_at || c.last_message_at || c.updated_at
                    ? new Date(c.last_at || c.last_message_at || c.updated_at).toLocaleTimeString(
                        [],
                        {
                          hour: '2-digit',
                          minute: '2-digit',
                        }
                      )
                    : formatCurrentTime(),
                unreadCount: Number(c.unread ?? c.unread_count ?? c.unreadCount ?? 0),
                salonId: String(c.business_id || c.user_id || c.id || ''),
                isSupport: c.role === 'support' || c.peer === 'trend_support',
              }));
              setConversations(mapped);
              AsyncStorage.setItem(CONVERSATIONS_STORAGE_KEY, JSON.stringify(mapped)).catch(
                () => {}
              );
            } else {
              setConversations([]);
              AsyncStorage.setItem(CONVERSATIONS_STORAGE_KEY, '[]').catch(() => {});
            }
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
          avatar: c.image || c.avatar || null,
          lastMessage: c.last_message || c.lastMessage || '',
          time:
            c.last_at || c.last_message_at || c.updated_at
              ? new Date(c.last_at || c.last_message_at || c.updated_at).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : formatCurrentTime(),
          unreadCount: Number(c.unread ?? c.unread_count ?? c.unreadCount ?? 0),
          salonId: String(c.business_id || c.user_id || c.id || ''),
          isSupport: c.role === 'support' || c.peer === 'trend_support',
        }));
        setConversations(mapped);
      } catch {
        // Non-fatal background sync
      }
    }, 8000);
    return () => clearInterval(timer);
  }, [profileData?.isLoggedIn]);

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
        [newId]: [
          {
            id: `sys_${Date.now()}`,
            type: 'dateDivider' as MessageType,
            text: 'Today',
            time: '',
            sender: 'system' as const,
          },
          {
            id: `sal_welcome_${Date.now()}`,
            type: 'text' as MessageType,
            sender: 'salon' as const,
            text: `Welcome to ${salon.name}! How can our specialists assist you today?`,
            time: formatCurrentTime(),
          },
        ],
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

      // Only simulate salon reply for unauthenticated preview/guest sessions
      if (message.sender !== 'salon' && !sentToBackend && !profileData?.isLoggedIn) {
        setTimeout(() => {
          const userLower = (message.text || '').toLowerCase();
          let salonReply =
            'Thanks for reaching out! One of our specialists will be with you right away.';

          if (message.image) {
            salonReply = 'That reference looks fantastic! We have specialists skilled in this exact style.';
          } else if (
            userLower.includes('price') ||
            userLower.includes('cost') ||
            userLower.includes('how much')
          ) {
            salonReply =
              'Our packages start from ₦8,500 depending on your hair or treatment package. Would you like to see available options?';
          } else if (
            userLower.includes('time') ||
            userLower.includes('open') ||
            userLower.includes('today') ||
            userLower.includes('available')
          ) {
            salonReply =
              'We are open today until 10:00 PM! You can tap any service card to book your preferred time slot.';
          } else if (userLower.includes('book') || userLower.includes('appointment')) {
            salonReply =
              'Awesome! You can view and book appointments directly through our service catalog here.';
          }

          const salonTime = formatCurrentTime();
          const salonMsg: MessageItem = {
            id: `sal_${Date.now()}`,
            type: 'text',
            text: salonReply,
            sender: 'salon',
            time: salonTime,
          };

          setMessagesMap((prevMap) => {
            const currentMessagesNow = prevMap[actualConvId] || [];
            const nextMap = {
              ...prevMap,
              [actualConvId]: [...currentMessagesNow, salonMsg],
            };
            AsyncStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify(nextMap)).catch(() => {});
            return nextMap;
          });

          setConversations((prevConvs) => {
            const convNow = prevConvs.find((c) => c.id === actualConvId);
            if (!convNow) return prevConvs;
            const rest = prevConvs.filter((c) => c.id !== convNow.id);
            const nextConvs = [
              { ...convNow, lastMessage: salonReply, time: salonTime },
              ...rest,
            ];
            AsyncStorage.setItem(CONVERSATIONS_STORAGE_KEY, JSON.stringify(nextConvs)).catch(
              () => {}
            );
            return nextConvs;
          });
        }, 1200);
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
          time: m.created_at
            ? new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : formatCurrentTime(),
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
