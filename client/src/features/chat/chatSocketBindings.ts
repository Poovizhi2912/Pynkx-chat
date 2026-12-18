import type { Socket } from 'socket.io-client';
import type { Message } from './types/chat.types';
import { getSocket } from '../../services/socketManager';
import { getMeRequest } from '../auth/services/auth.service';
import { useAuthStore } from '../../stores/authStore';
import { loadActiveConversationMessages, useChatStore } from '../../stores/chatStore';
import { notifyNewMessage } from '../../utils/desktopNotifications';

const PEER_TYPING_HIDE_MS = 3500;

const peerTypingHideTimeouts: Record<string, number> = {};

let typingEmitTimeout: number | null = null;

const clearPeerTypingHideTimeout = (conversationId: string) => {
  const timeoutId = peerTypingHideTimeouts[conversationId];
  if (timeoutId == null) return;
  window.clearTimeout(timeoutId);
  delete peerTypingHideTimeouts[conversationId];
};

const schedulePeerTypingHide = (conversationId: string) => {
  clearPeerTypingHideTimeout(conversationId);
  peerTypingHideTimeouts[conversationId] = window.setTimeout(() => {
    delete peerTypingHideTimeouts[conversationId];
    useChatStore.getState().setTypingForConversation(conversationId, false);
  }, PEER_TYPING_HIDE_MS);
};

const clearPeerTyping = (conversationId: string) => {
  clearPeerTypingHideTimeout(conversationId);
  useChatStore.getState().setTypingForConversation(conversationId, false);
};

export const bindChatSocket = (socket: Socket) => {
  const user = useAuthStore.getState().user;
  if (!user) return () => undefined;

  const handleReceiveMessage = ({ message }: { message: Message }) => {
    const store = useChatStore.getState();
    store.upsertReceivedMessage(message);

    if (message.senderId !== user._id) {
      clearPeerTyping(message.conversationId);
      socket.emit('message_delivered', {
        conversationId: message.conversationId,
        messageId: message._id,
      });
      const inActiveChat = message.conversationId === store.activeConversationId;
      if (inActiveChat) {
        socket.emit('message_read', { conversationId: message.conversationId });
      }
      const shouldNotify = !inActiveChat || document.hidden;
      if (shouldNotify) {
        const conv = store.conversations.find((c) => c._id === message.conversationId);
        const sender = conv?.participants.find((p) => p._id === message.senderId);
        notifyNewMessage(
          sender?.name ?? 'New message',
          message.content,
          message.messageType,
          message.conversationId,
          (id) => store.setActiveConversationId(id),
        );
      }
    }
  };

  const handleConversationUpdated = (payload: {
    conversationId: string;
    lastMessage: Message;
    senderId: string;
  }) => {
    useChatStore.getState().upsertConversationFromEvent(payload);
  };

  const handleConversationsChanged = () => {
    const store = useChatStore.getState();
    void store.loadConversations();
    void store.loadDirectoryUsers();
    void store.loadContactGroups();
  };

  const handleDirectoryChanged = () => {
    void useChatStore.getState().loadDirectoryUsers();
    void useChatStore.getState().loadConversations();
    void getMeRequest()
      .then((freshUser) => useAuthStore.getState().setUser(freshUser))
      .catch(() => undefined);
  };

  const handleGroupsChanged = () => {
    void useChatStore.getState().loadContactGroups();
  };

  const handleTypingStart = ({
    conversationId,
    userId,
  }: {
    conversationId: string;
    userId: string;
  }) => {
    if (userId !== user._id) {
      useChatStore.getState().setTypingForConversation(conversationId, true);
      schedulePeerTypingHide(conversationId);
    }
  };

  const handleTypingStop = ({
    conversationId,
    userId,
  }: {
    conversationId: string;
    userId: string;
  }) => {
    if (userId !== user._id) {
      clearPeerTyping(conversationId);
    }
  };

  const handleUserStatusChanged = ({
    userId,
    isOnline,
    lastSeen,
  }: {
    userId: string;
    isOnline: boolean;
    lastSeen: string;
  }) => {
    useChatStore.getState().updateParticipantStatus(userId, isOnline, lastSeen);
  };

  const handleMessageDelivered = ({
    conversationId,
    messageId,
    userId,
  }: {
    conversationId: string;
    messageId: string;
    userId: string;
  }) => {
    useChatStore.getState().markMessageDelivered(conversationId, messageId, userId);
  };

  const handleMessagesRead = ({
    conversationId,
    readerId,
    messageIds,
  }: {
    conversationId: string;
    readerId: string;
    messageIds: string[];
  }) => {
    useChatStore.getState().markMessagesReadByPeer(conversationId, readerId, messageIds);
  };

  const handleMessageDeleted = ({
    conversationId,
    messageId,
    scope,
    message,
    userId: actorId,
  }: {
    conversationId: string;
    messageId: string;
    scope: 'me' | 'everyone';
    message: Message | null;
    userId: string;
  }) => {
    if (scope === 'me' && String(actorId) !== String(user._id)) return;
    useChatStore.getState().applyDeletedMessage(conversationId, messageId, scope, message);
  };

  socket.on('receive_message', handleReceiveMessage);
  socket.on('conversation_updated', handleConversationUpdated);
  socket.on('conversations_changed', handleConversationsChanged);
  socket.on('directory_changed', handleDirectoryChanged);
  socket.on('groups_changed', handleGroupsChanged);
  socket.on('typing_start', handleTypingStart);
  socket.on('typing_stop', handleTypingStop);
  socket.on('user_status_changed', handleUserStatusChanged);
  socket.on('message_delivered', handleMessageDelivered);
  socket.on('messages_read', handleMessagesRead);
  socket.on('message_deleted', handleMessageDeleted);

  return () => {
    socket.off('receive_message', handleReceiveMessage);
    socket.off('conversation_updated', handleConversationUpdated);
    socket.off('conversations_changed', handleConversationsChanged);
    socket.off('directory_changed', handleDirectoryChanged);
    socket.off('groups_changed', handleGroupsChanged);
    socket.off('typing_start', handleTypingStart);
    socket.off('typing_stop', handleTypingStop);
    socket.off('user_status_changed', handleUserStatusChanged);
    socket.off('message_delivered', handleMessageDelivered);
    socket.off('messages_read', handleMessagesRead);
    socket.off('message_deleted', handleMessageDeleted);
    Object.values(peerTypingHideTimeouts).forEach((id) => window.clearTimeout(id));
    for (const key of Object.keys(peerTypingHideTimeouts)) {
      delete peerTypingHideTimeouts[key];
    }
  };
};

export const joinActiveConversationRoom = async (conversationId: string, socket: Socket | null) => {
  await loadActiveConversationMessages(conversationId);
  socket?.emit('join_conversation', conversationId);
};

export const leaveConversationRoom = (conversationId: string, socket: Socket | null) => {
  socket?.emit('leave_conversation', conversationId);
};

export const handleComposerTyping = (isTyping: boolean) => {
  const socket = getSocket();
  const activeConversationId = useChatStore.getState().activeConversationId;
  if (!socket || !activeConversationId) return;

  if (typingEmitTimeout != null) {
    window.clearTimeout(typingEmitTimeout);
    typingEmitTimeout = null;
  }

  if (isTyping) {
    socket.emit('typing_start', { conversationId: activeConversationId });
    typingEmitTimeout = window.setTimeout(() => {
      socket.emit('typing_stop', { conversationId: activeConversationId });
    }, 2500);
  } else {
    socket.emit('typing_stop', { conversationId: activeConversationId });
  }
};