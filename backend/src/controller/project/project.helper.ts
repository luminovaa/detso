import { Detso_Role, Prisma } from '@prisma/client';
import { generateFullUrl } from '../../utils/generate-full-url';
import { formatWIB } from '../../utils/time-fromat';

export const PROJECT_ALLOWED_ROLES = [
  Detso_Role.TENANT_OWNER,
  Detso_Role.TENANT_TEKNISI,
];

export const PROJECT_MAX_TOTAL_PHOTOS = 20;

export const PROJECT_INCLUDE = {
  creator: {
    select: {
      id: true,
      username: true,
      profile: {
        select: {
          full_name: true,
          avatar: true,
        },
      },
    },
  },
  photos: {
    select: {
      id: true,
      photo_url: true,
      uploaded_at: true,
      uploader: {
        select: {
          id: true,
          username: true,
          profile: {
            select: {
              full_name: true,
            },
          },
        },
      },
    },
    orderBy: {
      uploaded_at: 'asc' as const,
    },
  },
  schedules: {
    select: {
      id: true,
      title: true,
      start_time: true,
      end_time: true,
      status: true,
      notes: true,
      technician_id: true,
      technician: {
        select: {
          id: true,
          username: true,
          profile: {
            select: {
              full_name: true,
            },
          },
        },
      },
    },
    orderBy: {
      start_time: 'desc' as const,
    },
  },
} satisfies Prisma.Detso_ProjectInclude;

export type ProjectWithRelations = Prisma.Detso_ProjectGetPayload<{
  include: typeof PROJECT_INCLUDE;
}>;

export const formatProject = (project: ProjectWithRelations) => ({
  id: project.id,
  tenant_id: project.tenant_id,
  created_by: project.created_by,
  title: project.title,
  description: project.description ?? '',
  status: project.status,
  created_at: project.created_at,
  updated_at: project.updated_at,
  creator: project.creator
    ? {
        id: project.creator.id,
        username: project.creator.username,
        full_name: project.creator.profile?.full_name || null,
        avatar: generateFullUrl(project.creator.profile?.avatar || null),
      }
    : null,
  photos: project.photos.map((photo) => ({
    id: photo.id,
    photo_url: generateFullUrl(photo.photo_url),
    uploaded_at: photo.uploaded_at,
    uploader: photo.uploader
      ? {
          id: photo.uploader.id,
          username: photo.uploader.username,
          full_name: photo.uploader.profile?.full_name || null,
        }
      : null,
  })),
  schedules: project.schedules.map((schedule) => ({
    id: schedule.id,
    title: schedule.title || project.title,
    start_time: formatWIB(schedule.start_time),
    end_time: schedule.end_time ? formatWIB(schedule.end_time) : null,
    status: schedule.status,
    notes: schedule.notes || null,
    technician_id: schedule.technician_id,
    technician: schedule.technician
      ? {
          id: schedule.technician.id,
          username: schedule.technician.username,
          full_name: schedule.technician.profile?.full_name || null,
        }
      : null,
  })),
});

/**
 * Parses `delete_photo_ids` sent either as an array or as a JSON-stringified FormData field.
 */
export const parseDeletePhotoIds = (raw: unknown): string[] | undefined => {
  if (raw === undefined || raw === null || raw === '') return undefined;
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean);
      }
    } catch {
      return trimmed
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
    }
  }
  return undefined;
};
