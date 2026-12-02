import { useCallback, useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { Pressable, Text } from "react-native";
import { ActionButton, Card, Field, Heading, Muted, Notice, Screen, useUiStyles } from "@/components/ui";
import { apiRequest, getErrorMessage } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";

type Organization = { id: string; name: string; members: { role: string }[] };
type Project = { id: string; name: string; key: string; description: string | null; approvalStatus: string };
type Employee = { id: string; name: string | null; email: string };

export default function ProjectsScreen() {
  const { token } = useSession();
  const { colors } = useTheme();
  const uiStyles = useUiStyles();
  const router = useRouter();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [projects, setProjects] = useState<(Project & { organizationId: string })[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [description, setDescription] = useState("");
  const [employeeIds, setEmployeeIds] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setError("");
    try {
      const { organizations: items } = await apiRequest<{ organizations: Organization[] }>("/api/organizations", token);
      setOrganizations(items);
      const results = await Promise.all(items.map(async (organization) => {
        const { projects: orgProjects } = await apiRequest<{ projects: Project[] }>(`/api/organizations/${organization.id}/projects`, token);
        return orgProjects.map((project) => ({ ...project, organizationId: organization.id }));
      }));
      setProjects(results.flat());
      const manageable = items.find((item) => ["OWNER", "ADMIN"].includes(item.members[0]?.role ?? ""));
      setOrganizationId((current) => items.some((item) => item.id === current) ? current : manageable?.id || items[0]?.id || "");
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  }, [token]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!token || !organizationId) {
      setEmployees([]);
      return;
    }
    const organization = organizations.find((item) => item.id === organizationId);
    if (!organization || !["OWNER", "ADMIN"].includes(organization.members[0]?.role ?? "")) {
      setEmployees([]);
      return;
    }
    let active = true;
    void apiRequest<{ members: { user: Employee; role: string }[] }>(
      `/api/team/accounts?organizationId=${encodeURIComponent(organizationId)}`,
      token,
    ).then(({ members }) => {
      if (active) setEmployees(members.filter((member) => member.role === "MEMBER").map((member) => member.user));
    }).catch((reason: unknown) => {
      if (active) setError(getErrorMessage(reason));
    });
    return () => { active = false; };
  }, [organizationId, organizations, token]);

  const selectedOrganization = organizations.find((organization) => organization.id === organizationId);
  const canCreate = selectedOrganization && ["OWNER", "ADMIN"].includes(selectedOrganization.members[0]?.role ?? "");

  async function createProject() {
    if (!token || !organizationId) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await apiRequest(`/api/organizations/${organizationId}/projects`, token, {
        method: "POST",
        body: { name, key: key.toUpperCase(), description, employeeIds },
      });
      setName("");
      setKey("");
      setDescription("");
      setEmployeeIds([]);
      setNotice("Project created.");
      await load();
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Heading detail="Browse project scope, teams, tasks, and approvals.">Projects</Heading>
      {error ? <Notice error>{error}</Notice> : null}
      {organizations.length > 1 ? organizations.map((organization) => (
        <Pressable key={organization.id} onPress={() => setOrganizationId(organization.id)}>
          <Card>
            <Text style={[uiStyles.label, organizationId === organization.id && { color: colors.primary }]}>{organization.name}</Text>
            <Muted>{organization.members[0]?.role ?? "Member"}{organizationId === organization.id ? " · Selected" : ""}</Muted>
          </Card>
        </Pressable>
      )) : null}
      {canCreate ? (
        <Card>
          <Text style={uiStyles.label}>Create a project</Text>
          <Field label="Project name" value={name} onChangeText={setName} />
          <Field label="Project key" value={key} onChangeText={setKey} autoCapitalize="characters" maxLength={10} />
          <Field label="Scope and description" value={description} onChangeText={setDescription} multiline />
          <Text style={uiStyles.label}>Assign employees</Text>
          {employees.length ? employees.map((employee) => {
            const selected = employeeIds.includes(employee.id);
            return (
              <Pressable key={employee.id} onPress={() => setEmployeeIds((current) => selected ? current.filter((id) => id !== employee.id) : [...current, employee.id])}>
                <Muted>{selected ? "☑" : "☐"} {employee.name || employee.email}</Muted>
              </Pressable>
            );
          }) : <Muted>No active employees are available to assign.</Muted>}
          {notice ? <Notice>{notice}</Notice> : null}
          <ActionButton label="Create project" onPress={() => void createProject()} busy={busy} disabled={!name.trim() || !key.trim()} />
        </Card>
      ) : null}
      {projects.map((project) => (
        <Pressable key={project.id} onPress={() => router.push(`/project/${project.id}`)}>
          <Card>
            <Text style={uiStyles.label}>{project.name} <Text style={{ color: colors.primary }}>({project.key})</Text></Text>
            <Muted>{project.description || "No scope description"}</Muted>
            <Muted>{project.approvalStatus === "PENDING" ? "Awaiting approval" : project.approvalStatus}</Muted>
          </Card>
        </Pressable>
      ))}
      {!projects.length && !error ? <Muted>No projects yet. Create one or ask an organization admin.</Muted> : null}
    </Screen>
  );
}
