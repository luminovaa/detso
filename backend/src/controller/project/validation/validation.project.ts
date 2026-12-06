import { z } from 'zod';

export const PROJECT_STATUS_VALUES = ['PLANNED', 'IN_PROGRESS', 'COMPLETED'] as const;

export const projectPaginationSchema = z.object({
  page: z
    .string()
    .default('1')
    .transform((val) => parseInt(val, 10))
    .refine((val) => !Number.isNaN(val) && val > 0, { message: 'Halaman harus lebih besar dari 0' }),
  limit: z
    .string()
    .default('10')
    .transform((val) => parseInt(val, 10))
    .refine((val) => !Number.isNaN(val) && val > 0 && val <= 50, {
      message: 'Batas harus antara 1 sampai 50',
    }),
  search: z.string().trim().optional(),
  status: z.enum(PROJECT_STATUS_VALUES).optional(),
});

export const createProjectSchema = z.object({
  title: z.string().trim().min(1, 'Judul project wajib diisi').max(150, 'Judul project maksimal 150 karakter'),
  description: z.string().trim().max(2000, 'Deskripsi maksimal 2000 karakter').optional().nullable(),
  status: z.enum(PROJECT_STATUS_VALUES).optional().default('IN_PROGRESS'),
});

export const updateProjectSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Judul project wajib diisi')
    .max(150, 'Judul project maksimal 150 karakter')
    .optional(),
  description: z.string().trim().max(2000, 'Deskripsi maksimal 2000 karakter').optional().nullable(),
  status: z.enum(PROJECT_STATUS_VALUES).optional(),
  delete_photo_ids: z.array(z.string()).optional(),
});

export const updateProjectStatusSchema = z.object({
  status: z.enum(PROJECT_STATUS_VALUES),
});
