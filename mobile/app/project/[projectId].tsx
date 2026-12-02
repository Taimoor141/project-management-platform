import { useCallback, useEffect, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Pressable, Text } from "react-native";
import { ActionButton, Card, Field, Heading, Muted, Notice, Screen, uiStyles } from "@/components/ui";
import { apiRequest, getErrorMessage } from "@/lib/api";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

type Employee = { id: string; name: string | null; email: string };
type Project = {
  id: string; organizationId: string; name: string; key: string; description: string | null;
  approvalStatus: string; rejectionReason: string | null; organization: { name: string }; members: Employee[];
};
type Task = {
  id: string; title: string; description: string | null; status: string; priority: string;
  approvalStatus: string; rejectionReason: string | null; assignee: Employee | null;
};

export default function ProjectScreen() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  const { token } = useSession();
  const [project, setProject] = useState<Project | null>(null);
  const [available, setAvailable] = useState<Employee[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [assigneeId, setAssigneeId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token || !projectId) return;
    setError("");
    try {
      const [detail, taskResult] = await Promise.all([
        apiRequest<{ project: Project; availableEmployees: Employee[]; canManage: boolean }>(`/api/projects/${projectId}`, token),
        apiRequest<{ tasks: Task[] }>(`/api/projects/${projectId}/tasks`, token),
      ]);
      setProject(detail.project);
      setAvailable(detail.availableEmployees);
      setCanManage(detail.canManage);
      setTasks(taskResult.tasks);
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  }, [projectId, token]);

  useEffect(() => { void load(); }, [load]);

  async function addMembers() {
    if (!token || !projectId || !selectedIds.length) return;
    await perform(async () => {
      await apiRequest(`/api/projects/${projectId}/members`, token, { method: "POST", body: { employeeIds: selectedIds } });
      setSelectedIds([]);
      setNotice("Project team updated.");
      await load();
    });
  }

  async function createTask() {
    if (!token || !projectId) return;
    await perform(async () => {
      await apiRequest(`/api/projects/${projectId}/tasks`, token, {
        method: "POST",
        body: { title, description, priority, assigneeId: assigneeId || null },
      });
      setTitle("");
      setDescription("");
      setNotice("Task created.");
      await load();
    });
  }

  async function decideApproval(kind: "project" | "task", id: string, decision: "APPROVED" | "REJECTED") {
    if (!token) return;
    await perform(async () => {
      const path = kind === "project" ? `/api/projects/${id}/approval` : `/api/tasks/${id}/approval`;
      await apiRequest(path, token, { method: "POST", body: { decision, reason: "" } });
      setNotice(`${kind === "project" ? "Project" : "Task"} ${decision.toLowerCase()}.`);
      await load();
    });
  }

  async function perform(action: () => Promise<void>) {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await action();
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  if (!project && !error) return <Screen><Muted>Loading project...</Muted></Screen>;
  return (
    <Screen>
      <Heading detail={`${project?.key ?? ""} · ${project?.organization?.name ?? ""}`}>{project?.name ?? "Project"}</Heading>
      {error ? <Notice error>{error}</Notice> : null}
      {notice ? <Notice>{notice}</Notice> : null}
      <Card>
        <Text style={uiStyles.label}>Scope</Text>
        <Muted>{project?.description || "No scope description has been added."}</Muted>
        <Muted>Approval: {project?.approvalStatus}</Muted>
        {project?.rejectionReason ? <Notice error>Review note: {project.rejectionReason}</Notice> : null}
        {canManage && project?.approvalStatus === "PENDING" ? (
          <ApprovalButtons onApprove={() => void decideApproval("project", project.id, "APPROVED")} onReject={() => void decideApproval("project", project.id, "REJECTED")} disabled={busy} />
        ) : null}
      </Card>
      <Card>
        <Text style={uiStyles.label}>Project team</Text>
        {project?.members.length ? project.members.map((member) => <Muted key={member.id}>{member.name || member.email}</Muted>) : <Muted>No employees assigned yet.</Muted>}
        {canManage && available.length ? (
          <>
            <Text style={uiStyles.label}>Add employees</Text>
            {available.map((employee) => {
              const selected = selectedIds.includes(employee.id);
              return <Pressable key={employee.id} onPress={() => setSelectedIds((ids) => selected ? ids.filter((id) => id !== employee.id) : [...ids, employee.id])}>
                <Muted>{selected ? "☑" : "☐"} {employee.name || employee.email}</Muted>
              </Pressable>;
            })}
            <ActionButton label="Add selected employees" onPress={() => void addMembers()} busy={busy} disabled={!selectedIds.length} />
          </>
        ) : null}
      </Card>
      <Card>
        <Text style={uiStyles.label}>Create task</Text>
        <Field label="Task title" value={title} onChangeText={setTitle} />
        <Field label="Description" value={description} onChangeText={setDescription} multiline />
        <Text style={uiStyles.label}>Priority</Text>
        <Text style={uiStyles.muted}>{["LOW", "MEDIUM", "HIGH", "URGENT"].map((item, index) => (
          <Text key={item} onPress={() => setPriority(item)} style={{ color: priority === item ? colors.primary : colors.muted }}>{index ? "  ·  " : ""}{item}</Text>
        ))}</Text>
        {project?.members.length ? (
          <>
            <Text style={uiStyles.label}>Assign to</Text>
            <Pressable onPress={() => setAssigneeId("")}><Muted>{!assigneeId ? "◉" : "○"} Unassigned</Muted></Pressable>
            {project.members.map((member) => (
              <Pressable key={member.id} onPress={() => setAssigneeId((current) => current === member.id ? "" : member.id)}>
                <Muted>{assigneeId === member.id ? "◉" : "○"} {member.name || member.email}</Muted>
              </Pressable>
            ))}
          </>
        ) : null}
        <ActionButton label="Create task" onPress={() => void createTask()} busy={busy} disabled={title.trim().length < 2} />
      </Card>
      <Text style={uiStyles.label}>Tasks ({tasks.length})</Text>
      {tasks.map((task) => (
        <Card key={task.id}>
          <Text style={uiStyles.label}>{task.title}</Text>
          {task.description ? <Muted>{task.description}</Muted> : null}
          <Muted>{task.status.replace(/_/g, " ")} · {task.priority} · {task.assignee?.name || "Unassigned"}</Muted>
          <Muted>Approval: {task.approvalStatus}{task.rejectionReason ? ` · ${task.rejectionReason}` : ""}</Muted>
          {canManage && task.approvalStatus === "PENDING" ? (
            <ApprovalButtons onApprove={() => void decideApproval("task", task.id, "APPROVED")} onReject={() => void decideApproval("task", task.id, "REJECTED")} disabled={busy} />
          ) : null}
        </Card>
      ))}
      {!tasks.length ? <Muted>No tasks have been added to this project.</Muted> : null}
    </Screen>
  );
}

function ApprovalButtons({ onApprove, onReject, disabled }: { onApprove: () => void; onReject: () => void; disabled: boolean }) {
  return (
    <>
      <ActionButton label="Approve" onPress={onApprove} disabled={disabled} />
      <ActionButton label="Reject" onPress={onReject} variant="danger" disabled={disabled} />
    </>
  );
}
