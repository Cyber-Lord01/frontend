import { useState, useEffect } from 'react';
import { trendApi, getAuthToken, extractArray } from '../api/trendApi';

export type MessageType = 'text' | 'image' | 'serviceCard' | 'dateDivider';

export interface ServiceCardData {
  id: string;
  title: string;
  duration: string;
  rating: string;
  reviewsCount?: string;
  price: string;
  image: any;
}

export interface ChatMessage {
  id: string;
  type: MessageType;
  text?: string;
  image?: any;
  serviceCard?: ServiceCardData;
  time: string;
  sender: 'customer' | 'provider' | 'system';
  pending?: boolean;
}

export interface ProviderConversation {
  id: string;
  name: string;
  firstName: string;
  role: string;
  avatar: any;
  lastMessage: string;
  time: string;
  unreadCount: number;
  messages: ChatMessage[];
}

const TREND_SUPPORT_LOGO = require('../../../assets/images/trend-beauty-logo.jpg');
const DEFAULT_CONVERSATIONS: ProviderConversation[] = [];

let conversationsState: ProviderConversation[] = [...DEFAULT_CONVERSATIONS];
let cachedBusinessUserId: string | null = null;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function formatMsgTime(iso?: string): string {
  if (!iso) {
    const now = new Date();
    return `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

async function resolveBusinessUserId(): Promise<string | null> {
  if (cachedBusinessUserId) return cachedBusinessUserId;
  try {
    const me = await trendApi.auth.me('business');
    const id = me.ok ? String(me.data?.id || me.data?.user?.id || '') : '';
    if (id) {
      cachedBusinessUserId = id;
      return id;
    }
  } catch {
    // ignore
  }
  return null;
}

export const providerMessagesStore = {
  getConversations: (): ProviderConversation[] => {
    return conversationsState;
  },

  getConversation: (
    idOrName?: string,
    meta?: { name?: string; role?: string; avatar?: any }
  ): ProviderConversation => {
    if (!idOrName && !meta?.name) {
      return (
        conversationsState[0] || {
          id: '',
          name: 'Messages',
          firstName: 'Messages',
          role: 'Customer',
          avatar: null,
          lastMessage: '',
          time: '',
          unreadCount: 0,
          messages: [],
        }
      );
    }
    const query = (idOrName || '').toLowerCase().trim();
    const queryName = meta?.name ? meta.name.toLowerCase().trim() : '';

    const found = conversationsState.find(
      (c) =>
        (query && c.id.toLowerCase() === query) ||
        (query && c.name.toLowerCase() === query) ||
        (queryName && c.name.toLowerCase() === queryName)
    );

    if (found) {
      if (meta?.name && (!found.name || found.name === found.id)) {
        found.name = meta.name;
        found.firstName = meta.name.split(' ')[0] || meta.name;
      }
      if (meta?.avatar && !found.avatar) {
        found.avatar = meta.avatar;
      }
      return found;
    }

    // Create ad-hoc conversation if not found
    const resolvedName =
      meta?.name || (idOrName === 'trend_support' ? 'TREND Support' : idOrName || 'Customer');
    const newConv: ProviderConversation = {
      id: idOrName || resolvedName.toLowerCase().replace(/\s+/g, '-'),
      name: resolvedName,
      firstName: resolvedName.split(' ')[0] || resolvedName,
      role: meta?.role || (idOrName === 'trend_support' ? 'Official Support' : 'Customer'),
      avatar: idOrName === 'trend_support' ? TREND_SUPPORT_LOGO : meta?.avatar || null,
      lastMessage: '',
      time: '',
      unreadCount: 0,
      messages: [],
    };
    conversationsState = [newConv, ...conversationsState];
    notify();
    return newConv;
  },

  fetchMessages: async (
    peerId: string,
    meta?: { name?: string; role?: string; avatar?: any }
  ): Promise<void> => {
    const targetId = String(peerId || '').trim();
    if (!targetId) return;
    try {
      const token = await getAuthToken('business');
      if (!token) return;
      const [meId, res] = await Promise.all([
        resolveBusinessUserId(),
        trendApi.messages.list(targetId, 'business'),
      ]);
      if (!res.ok || !res.data) return;

      const rows = extractArray<any>(res.data, ['messages']);
      const mapped: ChatMessage[] = rows.map((m: any, idx: number) => {
        const senderId = String(m.sender_id || '');
        const isOutgoing = meId ? senderId === meId : senderId !== targetId;
        const hasMedia = typeof m.media_url === 'string' && m.media_url.trim().length > 0;
        const rawBody = typeof m.body === 'string' ? m.body.trim() : '';
        const cleanCaption =
          hasMedia && (rawBody === 'Photo' || rawBody === '📷 Photo') ? '' : rawBody;
        return {
          id: String(m.id || `remote_${idx}`),
          type: hasMedia ? 'image' : 'text',
          text: cleanCaption || undefined,
          image: hasMedia ? { uri: m.media_url.trim() } : undefined,
          time: formatMsgTime(m.created_at),
          sender: isOutgoing ? 'provider' : 'customer',
        };
      });

      const query = targetId.toLowerCase();
      const existing = conversationsState.find((c) => c.id.toLowerCase() === query);
      const pendingLocals = existing ? existing.messages.filter((m) => m.pending) : [];
      const mergedMessages = [...mapped, ...pendingLocals];
      const last = mergedMessages[mergedMessages.length - 1];
      const lastPreview = last
        ? last.text || (last.image ? 'Photo' : '')
        : existing?.lastMessage || '';
      const lastTime = last?.time || existing?.time || '';

      if (existing) {
        conversationsState = conversationsState.map((c) =>
          c.id.toLowerCase() === query
            ? {
                ...c,
                name: meta?.name || c.name,
                firstName: (meta?.name || c.name).split(' ')[0] || c.firstName,
                role: meta?.role || c.role,
                avatar: meta?.avatar || c.avatar,
                lastMessage: lastPreview,
                time: lastTime,
                unreadCount: 0,
                messages: mergedMessages,
              }
            : c
        );
      } else {
        const resolvedName =
          meta?.name || (targetId === 'trend_support' ? 'TREND Support' : targetId);
        conversationsState = [
          {
            id: targetId,
            name: resolvedName,
            firstName: resolvedName.split(' ')[0] || resolvedName,
            role: meta?.role || (targetId === 'trend_support' ? 'Official Support' : 'Customer'),
            avatar: targetId === 'trend_support' ? TREND_SUPPORT_LOGO : meta?.avatar || null,
            lastMessage: lastPreview,
            time: lastTime,
            unreadCount: 0,
            messages: mergedMessages,
          },
          ...conversationsState,
        ];
      }
      notify();
    } catch {
      // Keep existing local messages intact if offline
    }
  },

  markAsRead: (idOrName: string) => {
    const query = idOrName.toLowerCase().trim();
    conversationsState = conversationsState.map((c) => {
      if (
        c.id.toLowerCase() === query ||
        c.name.toLowerCase().includes(query) ||
        c.firstName.toLowerCase() === query
      ) {
        return { ...c, unreadCount: 0 };
      }
      return c;
    });
    notify();
  },

  sendMessage: async (
    idOrName: string,
    text: string,
    type: MessageType = 'text',
    image?: any,
    serviceCard?: ServiceCardData
  ): Promise<boolean> => {
    const query = idOrName.toLowerCase().trim();
    const timeStr = formatMsgTime();
    const localId = `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    const newMsg: ChatMessage = {
      id: localId,
      type,
      text: text || undefined,
      image,
      serviceCard,
      time: timeStr,
      sender: 'provider',
      pending: true,
    };

    let targetConv: ProviderConversation | undefined;

    conversationsState = conversationsState.map((c) => {
      if (
        c.id.toLowerCase() === query ||
        c.name.toLowerCase() === query
      ) {
        targetConv = c;
        const updatedMessages = [...c.messages, newMsg];
        return {
          ...c,
          lastMessage: text || (image ? 'Photo' : 'Service Card'),
          time: timeStr,
          messages: updatedMessages,
        };
      }
      return c;
    });

    if (!targetConv) {
      const resolvedName = idOrName === 'trend_support' ? 'TREND Support' : idOrName;
      const newConv: ProviderConversation = {
        id: idOrName,
        name: resolvedName,
        firstName: resolvedName.split(' ')[0] || resolvedName,
        role: idOrName === 'trend_support' ? 'Official Support' : 'Customer',
        avatar: null,
        lastMessage: text || (image ? 'Photo' : ''),
        time: timeStr,
        unreadCount: 0,
        messages: [newMsg],
      };
      conversationsState = [newConv, ...conversationsState];
      targetConv = newConv;
    }

    notify();

    // Sync outgoing message with live backend when authenticated
    const recipientId = targetConv?.id || idOrName;
    try {
      const token = await getAuthToken('business');
      if (!token) return false;
      let mediaUrl = '';
      const rawUri =
        typeof image === 'string'
          ? image
          : typeof (image as any)?.uri === 'string'
          ? (image as any).uri
          : '';
      if (rawUri.length > 0) {
        const up = await trendApi.uploads.uploadMedia(
          rawUri,
          'provider_chat.jpg',
          'image/jpeg',
          'business',
          'chat',
          { suppressNotice: true }
        );
        mediaUrl = up.data?.url || up.data?.secure_url || '';
        if (!mediaUrl && !text) {
          // Remove failed optimistic photo and let UI notify user
          conversationsState = conversationsState.map((c) =>
            c.id === recipientId
              ? { ...c, messages: c.messages.filter((m) => m.id !== localId) }
              : c
          );
          notify();
          return false;
        }
      }
      const res = await trendApi.messages.send(
        {
          to: recipientId,
          body: text || '',
          media_url: mediaUrl,
        },
        'business'
      );
      // Clear pending flag and refresh canonical server list
      conversationsState = conversationsState.map((c) =>
        c.id === recipientId
          ? {
              ...c,
              messages: res.ok
                ? c.messages.filter((m) => m.id !== localId)
                : c.messages.map((m) => (m.id === localId ? { ...m, pending: false } : m)),
            }
          : c
      );
      if (res.ok) {
        await providerMessagesStore.fetchMessages(recipientId);
      } else {
        notify();
      }
      return res.ok;
    } catch {
      conversationsState = conversationsState.map((c) =>
        c.id === recipientId
          ? { ...c, messages: c.messages.map((m) => (m.id === localId ? { ...m, pending: false } : m)) }
          : c
      );
      notify();
      return false;
    }
  },
};

export function useProviderMessagesStore() {
  const [conversations, setConversations] = useState<ProviderConversation[]>(conversationsState);

  useEffect(() => {
    const handleUpdate = () => {
      setConversations([...conversationsState]);
    };
    listeners.add(handleUpdate);
    return () => {
      listeners.delete(handleUpdate);
    };
  }, []);

  return {
    conversations,
    getConversation: providerMessagesStore.getConversation,
    fetchMessages: providerMessagesStore.fetchMessages,
    markAsRead: providerMessagesStore.markAsRead,
    sendMessage: providerMessagesStore.sendMessage,
  };
}

export default providerMessagesStore;
