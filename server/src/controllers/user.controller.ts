import { Request, Response } from 'express';
import * as contactLinkService from '../services/contactLink.service';
import * as userService from '../services/user.service';
import { AuthenticatedRequest } from '../types/auth.types';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

export const getUsers = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required.', 401);
  }
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;
  const users = await userService.listUsers(req.user.id, search);
  res.status(200).json({
    success: true,
    data: { users },
  });
});

export const getUserByUsername = asyncHandler(async (req: Request, res: Response) => {
  const username = String(req.params.username || '');
  const user = await userService.getPublicUserByUsername(username);
  res.status(200).json({
    success: true,
    data: { user },
  });
});

export const updateProfile = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required.', 401);
  }
  const user = await userService.updateProfile(req.user.id, req.body);
  const clientUser = await userService.toClientUser(user);
  res.status(200).json({
    success: true,
    data: { user: clientUser },
  });
});

export const getContactLinkVisitors = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }
    const visitors = await contactLinkService.listContactLinkVisitors(req.user.id);
    res.status(200).json({
      success: true,
      data: { visitors },
    });
  },
);

export const requestPublicListing = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }
    await contactLinkService.requestPublicListing(req.user.id);
    res.status(200).json({
      success: true,
      data: { requested: true },
    });
  },
);

export const getPublicListingRequests = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }
    const requests = await contactLinkService.listPublicListingRequests(req.user.id);
    res.status(200).json({
      success: true,
      data: { requests },
    });
  },
);

export const respondToPublicListingRequest = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }
    const visitorId = String(req.params.visitorId || '');
    const accept = Boolean(req.body?.accept);
    await contactLinkService.respondToPublicListingRequest(req.user.id, visitorId, accept);
    res.status(200).json({
      success: true,
      data: { visitorId, accept },
    });
  },
);

export const setContactLinkVisitorPublished = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }
    const visitorId = String(req.params.visitorId || '');
    const published = Boolean(req.body?.published);
    await contactLinkService.setVisitorPublishedByOwner(req.user.id, visitorId, published);
    res.status(200).json({
      success: true,
      data: { visitorId, published },
    });
  },
);
