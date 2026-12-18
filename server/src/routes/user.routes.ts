import { Router } from 'express';
import * as userController from '../controllers/user.controller';
import { protect } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  respondPublicListingSchema,
  setContactLinkVisitorPublishedSchema,
  updateProfileSchema,
} from '../validators/user.validator';

const router = Router();

router.get('/', protect, userController.getUsers);
router.get('/contact-link/visitors', protect, userController.getContactLinkVisitors);
router.get('/contact-link/public-requests', protect, userController.getPublicListingRequests);
router.post('/contact-link/public-request', protect, userController.requestPublicListing);
router.patch(
  '/contact-link/visitors/:visitorId/public-request',
  protect,
  validate(respondPublicListingSchema),
  userController.respondToPublicListingRequest,
);
router.patch(
  '/contact-link/visitors/:visitorId/published',
  protect,
  validate(setContactLinkVisitorPublishedSchema),
  userController.setContactLinkVisitorPublished,
);
router.patch('/profile', protect, validate(updateProfileSchema), userController.updateProfile);
router.get('/:username', userController.getUserByUsername);

export default router;
