export interface User {
  _id: string;
  name: string;
  username: string;
  email?: string;
  profilePicture?: string;
  bio?: string;
  isOnline: boolean;
  lastSeen: string;
  /** Directory visibility; contact link works regardless */
  isDiscoverable?: boolean;
  /** Set when this user joined via someone else's contact link */
  directoryManagedByLinkOwner?: {
    _id: string;
    name: string;
    username: string;
  };
  /** Guest asked the link owner to add them to the public directory */
  publicListingRequested?: boolean;
}

export interface ContactLinkVisitor {
  visitorId: string;
  name: string;
  username: string;
  profilePicture?: string;
  publishedToDirectory: boolean;
  publicListingRequested?: boolean;
  connectedAt: string;
}

export interface PublicListingRequest {
  visitorId: string;
  name: string;
  username: string;
  profilePicture?: string;
}