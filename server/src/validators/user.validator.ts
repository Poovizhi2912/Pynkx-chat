import { z } from 'zod';

export const updateProfileSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60).optional(),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .min(3, 'Username must be at least 3 characters')
      .max(30, 'Username cannot exceed 30 characters')
      .regex(
        /^[a-z0-9_.-]+$/,
        'Username can only contain lowercase letters, numbers, underscores, dots, and hyphens',
      )
      .optional(),
    bio: z.string().trim().max(200, 'Bio cannot exceed 200 characters').optional(),
    profilePicture: z
      .string()
      .trim()
      .max(2000)
      .refine(
        (val) =>
          val === '' ||
          val.startsWith('/api/uploads/') ||
          z.string().url().safeParse(val).success,
        'Profile picture must be a valid URL or an uploaded image',
      )
      .optional(),
    isDiscoverable: z.boolean().optional(),
  }),
});

export const respondPublicListingSchema = z.object({
  body: z.object({
    accept: z.boolean(),
  }),
  params: z.object({
    visitorId: z.string().min(1),
  }),
});

export const setContactLinkVisitorPublishedSchema = z.object({
  body: z.object({
    published: z.boolean(),
  }),
  params: z.object({
    visitorId: z.string().min(1),
  }),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>['body'];
