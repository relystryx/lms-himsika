import { apiClient, apiUpload } from '@/lib/api';
import type {
  ApiResponse,
  Conversation,
  Message,
  MessageType,
  UserProfile,
} from '@/types';

/** Helper untuk modul direct message & group chat (Socket.IO + REST). */
export const messageApi = {
  getConversations: (token: string) =>
    apiClient<ApiResponse<Conversation[]>>('/messages/conversations', { token }),

  getPrivateMessages: (partnerId: string, token: string) =>
    apiClient<ApiResponse<Message[]>>(`/messages/dm/${partnerId}`, { token }),

  getGroupMessages: (groupId: string, token: string) =>
    apiClient<ApiResponse<Message[]>>(`/messages/group/${groupId}`, { token }),

  getGroupMembers: (groupId: string, token: string) =>
    apiClient<ApiResponse<{ user: UserProfile; joinedAt: string }[]>>(
      `/messages/group/${groupId}/members`,
      { token },
    ),

  sendMessage: (
    data: {
      receiverId?: string;
      groupId?: string;
      content?: string;
      type?: MessageType;
      metadata?: Record<string, unknown>;
    },
    token: string,
  ) =>
    apiClient<ApiResponse<Message>>('/messages/send', {
      method: 'POST',
      token,
      body: JSON.stringify(data),
    }),

  sendMessageWithImage: (formData: FormData, token: string) =>
    apiUpload<ApiResponse<Message>>('/messages/send', formData, token, 'POST'),

  updateMessage: (id: string, content: string, token: string) =>
    apiClient<ApiResponse<Message>>(`/messages/${id}`, {
      method: 'PUT',
      token,
      body: JSON.stringify({ content }),
    }),

  deleteMessage: (id: string, token: string) =>
    apiClient<ApiResponse<Message>>(`/messages/${id}`, {
      method: 'DELETE',
      token,
    }),

  clearChat: (data: { partnerId?: string; groupId?: string }, token: string) =>
    apiClient<ApiResponse<{ cleared: number }>>('/messages/clear', {
      method: 'POST',
      token,
      body: JSON.stringify(data),
    }),

  handleApprovalAction: (id: string, action: 'APPROVE' | 'REJECT', token: string) =>
    apiClient<ApiResponse<Message>>(`/messages/approval/${id}/action`, {
      method: 'POST',
      token,
      body: JSON.stringify({ action }),
    }),

  getUsers: (token: string) =>
    apiClient<ApiResponse<UserProfile[]>>('/messages/users', { token }),

  searchUsers: (query: string, token: string) =>
    apiClient<ApiResponse<UserProfile[]>>(
      `/messages/users/search?q=${encodeURIComponent(query)}`,
      { token },
    ),

  getUserProfile: (userId: string, token: string) =>
    apiClient<ApiResponse<UserProfile>>(`/messages/user/${userId}/profile`, { token }),
};
