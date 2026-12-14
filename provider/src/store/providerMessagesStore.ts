import { useState, useEffect } from 'react';
import { trendApi, getAuthToken } from '../api/trendApi';

export type MessageType = 'text' | 'image' | 'serviceCard' | 'dateDivider';

export interface ServiceCardData {
  title: string;
  image: any;
  duration: string;
  rating: string;
  reviewsCount?: string;
  price: string;
}

export interface ChatMessage {
  id: string;
  type?: MessageType;
  text?: string;
  image?: any;
  serviceCard?: ServiceCardData;
  time: string;
  sender: 'provider' | 'customer';
}

export interface ProviderConversation {
  id: string;
  name: string;
  firstName: string;
  role?: string;
  avatar: any;
  lastMessage: string;
  time: string;
  unreadCount: number;
  messages: ChatMessage[];
}

const DEFAULT_CONVERSATIONS: ProviderConversation[] = [];

let conversationsState: ProviderConversation[] = [...DEFAULT_CONVERSATIONS];
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

export const providerMessagesStore = {
  getConversations: (): ProviderConversation[] => {
    return conversationsState;
  },

  getConversation: (
    idOrName?: string,
    meta?: { name?: string; role?: string; avatar?: any }
  ): ProviderConversation => {
    if (!idOrName && !meta?.name) return conversationsState[0] || { id: '', name: 'Messages', firstName: 'Messages', role: 'Customer', avatar: null, lastMessage: '', time: '', unreadCount: 0, messages: [] };
    const query = (idOrName || '').toLowerCase().trim();
    const queryName = meta?.name ? meta.name.toLowerCase().trim() : '';

    const found = conversationsState.find(
      (c) =>
        (query && c.id.toLowerCase() === query) ||
        (query && c.name.toLowerCase() === query) ||
        (queryName && c.name.toLowerCase() === queryName) ||
        (queryName && c.name.toLowerCase().includes(queryName)) ||
        (query.length > 2 && c.name.toLowerCase().includes(query)) ||
        (query.length > 2 && c.firstName.toLowerCase() === query)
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
    const resolvedName = meta?.name || idOrName || 'Customer';
    const newConv: ProviderConversation = {
      id: idOrName || resolvedName.toLowerCase().replace(/\s+/g, '-'),
      name: resolvedName,
      firstName: resolvedName.split(' ')[0] || resolvedName,
      role: meta?.role || 'Customer',
      avatar: meta?.avatar || null,
      lastMessage: '',
      time: 'Just now',
      unreadCount: 0,
      messages: [],
    };
    conversationsState = [newConv, ...conversationsState];
    notify();
    return newConv;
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

  sendMessage: (
    idOrName: string,
    text: string,
    type: MessageType = 'text',
    image?: any,
    serviceCard?: ServiceCardData
  ) => {
    const query = idOrName.toLowerCase().trim();
    const now = new Date();
    const hours = now.getHours().toString().padStart(2, '0');
    const minutes = now.getMinutes().toString().padStart(2, '0');
    const timeStr = `${hours}:${minutes}`;

    const newMsg: ChatMessage = {
      id: Date.now().toString(),
      type,
      text,
      image,
      serviceCard,
      time: timeStr,
      sender: 'provider', // Provider is the user of this partner app!
    };

    let targetConv: ProviderConversation | undefined;

    conversationsState = conversationsState.map((c) => {
      if (
        c.id.toLowerCase() === query ||
        c.name.toLowerCase().includes(query) ||
        c.firstName.toLowerCase() === query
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
      // Add and append
      const newConv: ProviderConversation = {
        id: idOrName,
        name: idOrName,
        firstName: idOrName.split(' ')[0] || idOrName,
        role: 'Customer',
        avatar: null,
        lastMessage: text,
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
    getAuthToken('business')
      .then(async (token) => {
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
            'chat'
          );
          mediaUrl = up.data?.url || up.data?.secure_url || '';
        }
        const res = await trendApi.messages.send(
          {
            to: recipientId,
            body: text || (image ? 'Photo' : 'Service Card'),
            media_url: mediaUrl,
          },
          'business'
        );
        return res.ok;
      })
      .catch(() => false);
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
    markAsRead: providerMessagesStore.markAsRead,
    sendMessage: providerMessagesStore.sendMessage,
  };
}

export default providerMessagesStore;
