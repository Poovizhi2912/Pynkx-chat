import mongoose from 'mongoose';
import { IUser, UserModel } from '../models/User.model';
import { AppError } from '../utils/AppError';
import { UpdateProfileInput } from '../validators/user.validator';
import {
  getContactLinkDirectoryUserIds,
  getDirectoryManagerForVisitor,
  getVisitorPublicListingRequested,
  isVisitorDirectoryManaged,
} from './contactLink.service';

export interface PublicUserProfile {
  _id: string;
  name: string;
  username: string;
  profilePicture?: string;
  bio?: string;
  isOnline: boolean;
  lastSeen: Date;
}

const PUBLIC_USER_PROJECTION = 'name username profilePicture bio isOnline lastSeen';

export const listUsers = async (
  currentUserId: string,
  searchQuery?: string,
): Promise<IUser[]> => {
  const selfObjectId = new mongoose.Types.ObjectId(currentUserId);
  const viewer = await UserModel.findById(currentUserId).select('isDiscoverable');
  const viewerIsPrivate = viewer?.isDiscoverable === false;

  const contactLinkIds = await getContactLinkDirectoryUserIds(currentUserId);
  const linkedObjectIds = contactLinkIds.map((id) => new mongoose.Types.ObjectId(id));

  let visibilityOr: Record<string, unknown>[];
  if (viewerIsPrivate) {
    if (linkedObjectIds.length === 0) {
      return [];
    }
    visibilityOr = [{ _id: { $in: linkedObjectIds } }];
  } else {
    visibilityOr = [{ isDiscoverable: { $ne: false } }];
    if (linkedObjectIds.length > 0) {
      visibilityOr.push({ _id: { $in: linkedObjectIds } });
    }
  }

  const filter: Record<string, unknown> = {
    _id: { $ne: selfObjectId },
    $and: [{ $or: visibilityOr }],
  };

  if (searchQuery && searchQuery.trim().length > 0) {
    const escaped = searchQuery.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    (filter.$and as Record<string, unknown>[]).push({
      $or: [{ name: regex }, { username: regex }],
    });
  }

  return UserModel.find(filter)
    .select(PUBLIC_USER_PROJECTION)
    .sort({ isOnline: -1, name: 1 })
    .limit(50);
};

export const getPublicUserByUsername = async (
  username: string,
): Promise<PublicUserProfile> => {
  const normalized = username.trim().toLowerCase();
  const user = await UserModel.findOne({ username: normalized }).select(PUBLIC_USER_PROJECTION);

  if (!user) {
    throw new AppError('User not found.', 404);
  }

  return {
    _id: user._id.toString(),
    name: user.name,
    username: user.username,
    profilePicture: user.profilePicture,
    bio: user.bio,
    isOnline: user.isOnline,
    lastSeen: user.lastSeen,
  };
};

export const toClientUser = async (user: IUser): Promise<Record<string, unknown>> => {
  const payload = user.toJSON() as Record<string, unknown>;
  if (await isVisitorDirectoryManaged(user._id.toString())) {
    payload.directoryManagedByLinkOwner =
      await getDirectoryManagerForVisitor(user._id.toString());
    payload.publicListingRequested = await getVisitorPublicListingRequested(user._id.toString());
  }
  return payload;
};

export const updateProfile = async (
  userId: string,
  input: UpdateProfileInput,
): Promise<IUser> => {
  if (input.isDiscoverable !== undefined && (await isVisitorDirectoryManaged(userId))) {
    throw new AppError(
      'Global directory visibility for your account is controlled by the person who invited you via their contact link.',
      403,
    );
  }

  if (input.username) {
    const existing = await UserModel.findOne({
      username: input.username.toLowerCase(),
      _id: { $ne: userId },
    });
    if (existing) {
      throw new AppError('This username is already taken.', 409);
    }
  }

  const updateFields: Record<string, unknown> = {};
  if (input.name !== undefined) updateFields.name = input.name;
  if (input.username !== undefined) updateFields.username = input.username.toLowerCase();
  if (input.bio !== undefined) updateFields.bio = input.bio;
  if (input.profilePicture !== undefined) updateFields.profilePicture = input.profilePicture;
  if (input.isDiscoverable !== undefined) updateFields.isDiscoverable = input.isDiscoverable;

  const updated = await UserModel.findByIdAndUpdate(userId, updateFields, {
    new: true,
    runValidators: true,
  });

  if (!updated) {
    throw new AppError('User not found.', 404);
  }

  return updated;
};
