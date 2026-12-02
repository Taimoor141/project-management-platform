import { ApprovalStatus, ProjectRole, Role, TaskStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { canAccessOrganization, getOrganizationMemberRole } from "./organizations";

const projectTimelineSchema = z.object({
  startDate: z.coerce.date().nullable(),
  dueDate: z.coerce.date().nullable(),
}).refine(
  ({ startDate, dueDate }) => !startDate || !dueDate || startDate <= dueDate,
  "Project start date must be on or before its due date",
);

const projectRoleSchema = z.object({ role: z.nativeEnum(ProjectRole) });
const updateSchema = z.object({ body: z.string().trim().min(1).max(5000) });
const workflowSchema = z.object({
  status: z.nativeEnum(TaskStatus).optional(),
  startDate: z.coerce.date().nullable().optional(),
  dueDate: z.coerce.date().nullable().optional(),
}).refine(
  (value) => Object.keys(value).length > 0,
  "At least one workflow field is required",
).refine(
  ({ startDate, dueDate }) => !startDate || !dueDate || startDate <= dueDate,
  "Task start date must be on or before its due date",
);

async function requireProjectAccess(userId: string, projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, organizationId: true, archivedAt: true, approvalStatus: true },
  });
  if (!project || project.archivedAt) throw new Error("PROJECT_NOT_FOUND");

  const organizationRole = await getOrganizationMemberRole(userId, project.organizationId);
  if (!organizationRole || !(await canAccessOrganization(userId, project.organizationId))) {
    throw new Error("PROJECT_ACCESS_DENIED");
  }

  const isAdmin = organizationRole === Role.OWNER || organizationRole === Role.ADMIN;
  const projectMember = isAdmin ? null : await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
    select: { userId: true },
  });
  if (!isAdmin && !projectMember) throw new Error("PROJECT_MEMBER_REQUIRED");

  return { project, organizationRole, isAdmin };
}

export async function updateProjectTimeline(userId: string, projectId: string, input: unknown) {
  const parsed = projectTimelineSchema.parse(input);
  const { project, isAdmin } = await requireProjectAccess(userId, projectId);
  if (!isAdmin) throw new Error("PROJECT_ADMIN_REQUIRED");
  if (project.approvalStatus !== ApprovalStatus.APPROVED) throw new Error("PROJECT_NOT_APPROVED");

  return prisma.project.update({
    where: { id: projectId },
    data: { startDate: parsed.startDate, dueDate: parsed.dueDate },
    select: { id: true, startDate: true, dueDate: true },
  });
}

export async function assignProjectRole(userId: string, projectId: string, memberUserId: string, input: unknown) {
  const { project, isAdmin } = await requireProjectAccess(userId, projectId);
  if (!isAdmin) throw new Error("PROJECT_MEMBER_MANAGEMENT_REQUIRED");
  if (project.approvalStatus !== ApprovalStatus.APPROVED) throw new Error("PROJECT_NOT_APPROVED");

  const { role } = projectRoleSchema.parse(input);
  const member = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId: memberUserId } },
    select: { id: true },
  });
  if (!member) throw new Error("PROJECT_MEMBER_NOT_FOUND");

  return prisma.projectMember.update({
    where: { id: member.id },
    data: { projectRole: role },
    select: { userId: true, projectRole: true },
  });
}

export async function updateTaskWorkflow(userId: string, taskId: string, input: unknown) {
  const parsed = workflowSchema.parse(input);
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: {
      id: true,
      projectId: true,
      assigneeId: true,
      startDate: true,
      dueDate: true,
      approvalStatus: true,
      status: true,
      archivedAt: true,
      project: { select: { organizationId: true, archivedAt: true, approvalStatus: true } },
    },
  });
  if (!task || task.archivedAt || task.project.archivedAt) throw new Error("TASK_NOT_FOUND");
  const { isAdmin } = await requireProjectAccess(userId, task.projectId);
  if (task.project.approvalStatus !== ApprovalStatus.APPROVED || task.approvalStatus !== ApprovalStatus.APPROVED) {
    throw new Error("TASK_NOT_APPROVED");
  }
  if (!isAdmin && task.assigneeId !== userId) throw new Error("TASK_UPDATE_DENIED");
  if (!isAdmin && (parsed.startDate !== undefined || parsed.dueDate !== undefined)) {
    throw new Error("PROJECT_ADMIN_REQUIRED");
  }
  const nextStartDate = parsed.startDate === undefined ? task.startDate : parsed.startDate;
  const nextDueDate = parsed.dueDate === undefined ? task.dueDate : parsed.dueDate;
  if (nextStartDate && nextDueDate && nextStartDate > nextDueDate) {
    throw new Error("TASK_DATE_RANGE_INVALID");
  }

  const updatedTask = await prisma.$transaction(async (transaction) => {
    const result = await transaction.task.update({
      where: { id: task.id },
      data: {
        ...parsed,
        ...(parsed.status === undefined
          ? {}
          : { completedAt: parsed.status === TaskStatus.DONE ? new Date() : null }),
      },
    });

    await transaction.activityLog.create({
      data: {
        organizationId: task.project.organizationId,
        projectId: task.projectId,
        taskId: task.id,
        actorUserId: userId,
        actionType: "TASK_UPDATED",
        actionDetail: JSON.stringify({ workflow: parsed }),
      },
    });

    return result;
  });

  return updatedTask;
}

export async function listProjectUpdates(userId: string, projectId: string) {
  const { project } = await requireProjectAccess(userId, projectId);
  if (project.approvalStatus !== ApprovalStatus.APPROVED) throw new Error("PROJECT_NOT_APPROVED");
  return prisma.projectUpdate.findMany({
    where: { projectId },
    include: {
      author: { select: { id: true, name: true, email: true } },
      comments: {
        include: { author: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function createProjectUpdate(userId: string, projectId: string, input: unknown) {
  const { body } = updateSchema.parse(input);
  const { project } = await requireProjectAccess(userId, projectId);
  if (project.approvalStatus !== ApprovalStatus.APPROVED) throw new Error("PROJECT_NOT_APPROVED");
  return prisma.projectUpdate.create({
    data: { projectId, authorId: userId, body },
    include: {
      author: { select: { id: true, name: true, email: true } },
      comments: {
        include: { author: { select: { id: true, name: true, email: true } } },
      },
    },
  });
}

export async function createProjectUpdateComment(userId: string, updateId: string, input: unknown) {
  const { body } = updateSchema.parse(input);
  const update = await prisma.projectUpdate.findUnique({
    where: { id: updateId },
    select: { projectId: true },
  });
  if (!update) throw new Error("PROJECT_UPDATE_NOT_FOUND");
  const { project } = await requireProjectAccess(userId, update.projectId);
  if (project.approvalStatus !== ApprovalStatus.APPROVED) throw new Error("PROJECT_NOT_APPROVED");

  return prisma.projectUpdateComment.create({
    data: { updateId, authorId: userId, body },
    include: { author: { select: { id: true, name: true, email: true } } },
  });
}
