import type { ContactLinkVisitor, PublicListingRequest, User } from '../types/user.types';
import { api } from '../../../services/api';

interface UsersListResponse {
  success: boolean;
  data: {
    users: User[];
  };
}

interface UserResponse {
  success: boolean;
  data: {
    user: User;
  };
}

export interface UpdateProfilePayload {
  name?: string;
  username?: string;
  bio?: string;
  profilePicture?: string;
  isDiscoverable?: boolean;
}

export const getUsersRequest = async (search?: string): Promise<User[]> => {
  const { data } = await api.get<UsersListResponse>('/users', {
    params: search?.trim() ? { search: search.trim() } : undefined,
  });
  return data.data.users;
};

export const getPublicUserByUsernameRequest = async (username: string): Promise<User> => {
  const { data } = await api.get<UserResponse>(`/users/${encodeURIComponent(username)}`);
  return data.data.user;
};

export const updateProfileRequest = async (payload: UpdateProfilePayload): Promise<User> => {
  const { data } = await api.patch<UserResponse>('/users/profile', payload);
  return data.data.user as User;
};

interface ContactLinkVisitorsResponse {
  success: boolean;
  data: { visitors: ContactLinkVisitor[] };
}

export const getContactLinkVisitorsRequest = async (): Promise<ContactLinkVisitor[]> => {
  const { data } = await api.get<ContactLinkVisitorsResponse>('/users/contact-link/visitors');
  return data.data.visitors;
};

export const setContactLinkVisitorPublishedRequest = async (
  visitorId: string,
  published: boolean,
): Promise<void> => {
  await api.patch(`/users/contact-link/visitors/${encodeURIComponent(visitorId)}/published`, {
    published,
  });
};

export const requestPublicListingRequest = async (): Promise<void> => {
  await api.post('/users/contact-link/public-request');
};

interface PublicListingRequestsResponse {
  success: boolean;
  data: { requests: PublicListingRequest[] };
}

export const getPublicListingRequestsRequest = async (): Promise<PublicListingRequest[]> => {
  const { data } = await api.get<PublicListingRequestsResponse>('/users/contact-link/public-requests');
  return data.data.requests;
};

export const respondToPublicListingRequest = async (
  visitorId: string,
  accept: boolean,
): Promise<void> => {
  await api.patch(
    `/users/contact-link/visitors/${encodeURIComponent(visitorId)}/public-request`,
    { accept },
  );
};
