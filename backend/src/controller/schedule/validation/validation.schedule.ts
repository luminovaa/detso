import { z } from "zod";

const optionalBooleanFromForm = z.preprocess((val) => {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const normalized = val.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0' || normalized === '') return false;
  }
  return val;
}, z.boolean().optional());

export const createWorkScheduleSchema = z
  .object({
    technician_id: z.string().min(1, 'ID teknisi harus diisi'),
    title: z.string().optional().nullable(),
    start_time: z.string().datetime('Format waktu tidak valid'),
    end_time: z.string().datetime('Format waktu tidak valid').optional().nullable(),
    status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED']).default('SCHEDULED'),
    notes: z.string().optional().nullable(),
    ticket_id: z.string().optional().nullable(),
    project_id: z.string().optional().nullable(),
  })
  .refine(
    (data) => !(data.ticket_id?.trim() && data.project_id?.trim()),
    { message: 'Jadwal hanya dapat terhubung ke Tiket atau Project, tidak keduanya' },
  );

export const scheduleFilterSchema = z.object({
  month: z.coerce.number().min(1).max(12).optional(),
  year: z.coerce.number().min(2000).max(2100).optional(),
  technician_id: z.string().optional(),
  status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED']).optional(),
  project_id: z.string().optional(),
});

export const updateScheduleSchema = z
  .object({
    technician_id: z.string().min(1, 'ID teknisi harus diisi').optional(),
    title: z.string().optional().nullable(),
    start_time: z.string().datetime('Format waktu tidak valid').optional(),
    end_time: z.string().datetime('Format waktu tidak valid').optional().nullable(),
    status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED']).optional(),
    notes: z.string().optional().nullable(),
    ticket_id: z.string().optional().nullable(),
    project_id: z.string().optional().nullable(),
    complete_project: optionalBooleanFromForm,
    image: z.string().optional().nullable(),
  })
  .refine(
    (data) => !(data.ticket_id?.trim() && data.project_id?.trim()),
    { message: 'Jadwal hanya dapat terhubung ke Tiket atau Project, tidak keduanya' },
  );
