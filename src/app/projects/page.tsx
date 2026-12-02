import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/auth";
import { getUserWorkspaceRole, listManageableOrganizations, listOrganizationProjects, listUserOrganizations } from "@/server/organizations";
import { WorkspaceHeader } from "../components/workspace-header";
import { ProjectCreateForm } from "./project-create-form";

export default async function ProjectsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  const [organizations, role, manageableOrganizations] = await Promise.all([
    listUserOrganizations(session.user.id),
    getUserWorkspaceRole(session.user.id),
    listManageableOrganizations(session.user.id),
  ]);
  const projects = (
    await Promise.all(organizations.map((organization) => listOrganizationProjects(session.user.id, organization.id)))
  ).flat();

  return (
    <main className="app-page">
      <div className="app-container">
        <WorkspaceHeader userName={session.user.name} role={role} organizationName={session.user.organizationName} />
        <div className="page-heading">
          <div>
            <p className="eyebrow">Portfolio</p>
            <h1 className="page-title">Projects</h1>
            <p className="page-description">A shared view of active projects across your organizations.</p>
          </div>
        </div>

        {manageableOrganizations.length > 0 ? (
          <section className="surface mb-6 p-6">
            <p className="eyebrow">Workspace administration</p>
            <h2 className="mt-2 text-xl font-semibold">Create a project</h2>
            <p className="mt-2 text-sm text-neutral-500">
              Define the project scope and assign employees from your organization.
            </p>
            <ProjectCreateForm
              organizations={manageableOrganizations.map((organization) => ({
                id: organization.id,
                name: organization.name,
                employees: organization.members
                  .filter((member) => member.role === "MEMBER")
                  .map((member) => member.user),
              }))}
            />
          </section>
        ) : null}

        {projects.length === 0 ? (
          <div className="empty-state md:col-span-3">
            No active projects are available yet.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-3">
            {projects.map((project) => (
              <Link href={`/projects/${project.id}`} key={project.id} className="surface block p-5 transition hover:-translate-y-0.5 hover:border-[var(--brand)]">
                <div className="mb-4 flex items-center justify-between gap-4">
                  <h2 className="text-xl font-semibold">{project.name}</h2>
                  <span className="rounded-md bg-[var(--surface-muted)] px-2 py-1 font-mono text-xs font-medium text-[var(--brand)]">{project.key}</span>
                </div>
                {project.description ? <p className="mb-3 line-clamp-2 text-sm text-neutral-600">{project.description}</p> : null}
                <p className="text-sm capitalize text-neutral-500">{project.status.toLowerCase()}</p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
