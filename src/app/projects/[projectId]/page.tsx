import { getServerSession } from "next-auth";
import { notFound, redirect } from "next/navigation";
import { authOptions } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getOrganizationMemberRole, getUserWorkspaceRole } from "@/server/organizations";
import { listProjectTasks } from "@/server/tasks";
import { TaskCreateForm } from "./task-create-form";
import { ProjectEmployeesManager } from "./project-employees-manager";
import { ProjectWorkflow } from "./project-workflow";
import { WorkspaceHeader } from "../../components/workspace-header";

type ProjectPageProps = {
  params: Promise<{ projectId: string }>;
};

export default async function ProjectPage({ params }: ProjectPageProps) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  const { projectId } = await params;
  const role = await getUserWorkspaceRole(session.user.id);
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      name: true,
      key: true,
      status: true,
      description: true,
      startDate: true,
      dueDate: true,
      approvalStatus: true,
      organizationId: true,
      organization: {
        select: {
          name: true,
          members: {
            where: { status: "ACTIVE", role: "MEMBER" },
            select: { user: { select: { id: true, name: true, email: true } } },
          },
        },
      },
      members: { select: { userId: true, projectRole: true } },
    },
  });

  if (!project) {
    notFound();
  }

  const organizationRole = await getOrganizationMemberRole(session.user.id, project.organizationId);
  let tasks;
  try {
    tasks = await listProjectTasks(session.user.id, projectId);
  } catch {
    notFound();
  }

  const employeeIds = new Set(project.members.map((member) => member.userId));
  const projectRoles = new Map(project.members.map((member) => [member.userId, member.projectRole]));
  const employees = project.organization.members.map((member) => member.user);
  const assignedEmployees = employees
    .filter((employee) => employeeIds.has(employee.id))
    .map((employee) => ({ ...employee, projectRole: projectRoles.get(employee.id) ?? "CONTRIBUTOR" }));
  const availableEmployees = employees.filter((employee) => !employeeIds.has(employee.id));
  const canManageProject = organizationRole === "OWNER" || organizationRole === "ADMIN";

  return (
    <main className="app-page">
      <div className="app-container">
        <WorkspaceHeader userName={session.user.name} role={role} organizationName={session.user.organizationName} />
        <section className="page-heading">
          <p className="eyebrow">{project.organization.name}</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="page-title mt-0">{project.name}</h1>
            <span className="rounded-md bg-[var(--surface-muted)] px-2 py-1 font-mono text-xs font-medium text-[var(--brand)]">{project.key}</span>
          </div>
          <p className="page-description capitalize">{project.status.toLowerCase()} project</p>
          {project.description ? <p className="mt-4 max-w-3xl whitespace-pre-wrap text-sm leading-6 text-neutral-600">{project.description}</p> : null}
          <p className="mt-3 text-sm text-neutral-500">
            {project.startDate ? `Starts ${project.startDate.toLocaleDateString()}` : "Start date not set"}
            {" · "}
            {project.dueDate ? `Due ${project.dueDate.toLocaleDateString()}` : "No target date"}
          </p>
        </section>

        <section className="surface mt-5 p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="eyebrow">Project team</p>
              <h2 className="mt-2 text-lg font-semibold">Employees</h2>
            </div>
            <span className="text-xs text-neutral-500">{assignedEmployees.length} assigned</span>
          </div>
          {assignedEmployees.length === 0 ? (
            <p className="empty-copy mt-4">No employees have been added to this project yet.</p>
          ) : (
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {assignedEmployees.map((employee) => (
                <li key={employee.id} className="rounded-lg border border-[var(--line)] p-3">
                  <strong className="block text-sm font-medium">{employee.name}</strong>
                  <span className="text-xs text-neutral-500">{employee.email}</span>
                  <span className="mt-1 block text-xs font-medium text-[var(--brand)]">{employee.projectRole.replace("_", " ").toLowerCase()}</span>
                </li>
              ))}
            </ul>
          )}
          {canManageProject && project.approvalStatus === "APPROVED" ? (
            <ProjectEmployeesManager projectId={project.id} employees={availableEmployees} assignedEmployees={assignedEmployees} />
          ) : null}
        </section>

        <section className="surface p-6">
          <h2 className="text-lg font-semibold">Add a task</h2>
          <TaskCreateForm projectId={project.id} />
        </section>

        <ProjectWorkflow
          projectId={project.id}
          initialStartDate={project.startDate?.toISOString() ?? null}
          initialDueDate={project.dueDate?.toISOString() ?? null}
          initialTasks={tasks.map((task) => ({
            id: task.id,
            title: task.title,
            status: task.status,
            priority: task.priority,
            startDate: task.startDate?.toISOString() ?? null,
            dueDate: task.dueDate?.toISOString() ?? null,
            assignee: task.assignee ? { id: task.assignee.id, name: task.assignee.name } : null,
          }))}
          canManage={canManageProject && project.approvalStatus === "APPROVED"}
          canPostUpdates={project.approvalStatus === "APPROVED" && (
            canManageProject || assignedEmployees.some((employee) => employee.id === session.user.id)
          )}
          currentUserId={session.user.id}
        />
      </div>
    </main>
  );
}
