import { Detso_Role, Prisma } from '@prisma/client';
import { generateFullUrl } from '../../utils/generate-full-url';
import { formatWIB } from '../../utils/time-fromat';

export const SCHEDULE_INCLUDE = {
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
  ticket: {
    select: {
      id: true,
      title: true,
      description: true,
      priority: true,
      status: true,
      customer: {
        select: {
          id: true,
          name: true,
          phone: true,
          address: true,
        },
      },
    },
  },
  project: {
    select: {
      id: true,
      title: true,
      description: true,
      status: true,
      deleted_at: true,
      _count: {
        select: {
          photos: true,
        },
      },
    },
  },
} satisfies Prisma.Detso_Work_ScheduleInclude;

export type ScheduleWithRelations = Prisma.Detso_Work_ScheduleGetPayload<{
  include: typeof SCHEDULE_INCLUDE;
}>;

/**
 * Formats a work schedule record for API responses with role-based project masking.
 * TENANT_ADMIN sees the occupied time slot without confidential project details.
 */
export const formatSchedule = (
  schedule: ScheduleWithRelations,
  viewerRole: Detso_Role,
) => {
  const activeProject =
    schedule.project && !schedule.project.deleted_at ? schedule.project : null;
  const shouldMaskProject = viewerRole === Detso_Role.TENANT_ADMIN;

  let resolvedTitle = schedule.title || schedule.notes;
  if (schedule.ticket) {
    resolvedTitle = schedule.ticket.title;
  } else if (schedule.project_id) {
    resolvedTitle = shouldMaskProject
      ? schedule.title || 'Jadwal Project'
      : schedule.title || activeProject?.title || schedule.project?.title || schedule.notes;
  }

  return {
    id: schedule.id,
    title: resolvedTitle,
    start_time: formatWIB(schedule.start_time),
    end_time: schedule.end_time ? formatWIB(schedule.end_time) : null,
    status: schedule.status,
    notes: schedule.notes || null,
    image: generateFullUrl(schedule.image),
    technician_id: schedule.technician_id,
    ticket_id: schedule.ticket_id || null,
    project_id: shouldMaskProject ? null : activeProject?.id || null,
    created_at: formatWIB(schedule.created_at),
    updated_at: schedule.updated_at ? formatWIB(schedule.updated_at) : null,
    technician: schedule.technician
      ? {
          id: schedule.technician.id,
          username: schedule.technician.username,
          full_name: schedule.technician.profile?.full_name || 'N/A',
        }
      : null,
    ticket: schedule.ticket
      ? {
          id: schedule.ticket.id,
          title: schedule.ticket.title,
          description: schedule.ticket.description,
          priority: schedule.ticket.priority,
          status: schedule.ticket.status,
          customer: schedule.ticket.customer,
        }
      : null,
    project:
      shouldMaskProject || !activeProject
        ? null
        : {
            id: activeProject.id,
            title: activeProject.title,
            description: activeProject.description ?? '',
            status: activeProject.status,
            photo_count: activeProject._count.photos,
          },
  };
};
