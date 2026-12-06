import { z } from 'zod';
import { basePaginationSchema } from '@/src/lib/base-schemas';
import { translateSchema } from '@/src/features/i18n/store';

export const PROJECT_STATUS_VALUES = ['PLANNED', 'IN_PROGRESS', 'COMPLETED'] as const;

export const getAllProjectSchema = basePaginationSchema.extend({
  status: z.enum(PROJECT_STATUS_VALUES).optional(),
});

export type GetAllProjectInput = z.infer<typeof getAllProjectSchema>;

export const createCreateProjectSchema = (locale?: 'en' | 'id') =>
  z.object({
    title: z
      .string()
      .trim()
      .min(1, translateSchema('validation.projectTitleRequired', locale))
      .max(150, translateSchema('validation.projectTitleMax150', locale)),
    description: z
      .string()
      .trim()
      .max(2000, translateSchema('validation.projectDescMax2000', locale))
      .optional()
      .nullable(),
    status: z.enum(PROJECT_STATUS_VALUES).optional(),
  });

export const createProjectSchema = createCreateProjectSchema();
export type CreateProjectInput = z.infer<typeof createProjectSchema>;

export const createUpdateProjectSchema = (locale?: 'en' | 'id') =>
  z.object({
    title: z
      .string()
      .trim()
      .min(1, translateSchema('validation.projectTitleRequired', locale))
      .max(150, translateSchema('validation.projectTitleMax150', locale))
      .optional(),
    description: z
      .string()
      .trim()
      .max(2000, translateSchema('validation.projectDescMax2000', locale))
      .optional()
      .nullable(),
    status: z.enum(PROJECT_STATUS_VALUES).optional(),
  });

export const updateProjectSchema = createUpdateProjectSchema();
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
