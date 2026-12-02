import { useCallback, useEffect, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { ActionButton, Card, Field, Heading, Muted, Notice, Screen, useUiStyles } from "@/components/ui";
import { apiRequest, getErrorMessage } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";

type ProjectRole = "LEAD" | "CONTRIBUTOR" | "REVIEWER";
type Employee = { id: string; name: string | null; email: string; projectRole?: ProjectRole };
type Project = {
  id: string; organizationId: string; name: string; key: string; description: string | null;
  startDate: string | null; dueDate: string | null; approvalStatus: string; rejectionReason: string | null;
  organization: { name: string }; members: Employee[];
};
type Task = {
  id: string; title: string; description: string | null; status: string; priority: string;
  startDate: string | null; dueDate: string | null; approvalStatus: string;
  rejectionReason: string | null; assignee: Employee | null;
};
type ProjectComment = { id: string; body: string; createdAt: string; author: Employee };
type ProjectUpdate = { id: string; body: string; createdAt: string; author: Employee; comments: ProjectComment[] };

const taskStatuses = ["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"];
const projectRoles: ProjectRole[] = ["LEAD", "CONTRIBUTOR", "REVIEWER"];

function dateInputValue(value: string | null | undefined) {
  return value ? new Date(value).toISOString().slice(0, 10) : "";
}

export default function ProjectScreen() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  const { token, user } = useSession();
  const { colors } = useTheme();
  const uiStyles = useUiStyles();
  const [project, setProject] = useState<Project | null>(null);
  const [available, setAvailable] = useState<Employee[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [updates, setUpdates] = useState<ProjectUpdate[]>([]);
  const [projectStartDate, setProjectStartDate] = useState("");
  const [projectDueDate, setProjectDueDate] = useState("");
  const [taskDates, setTaskDates] = useState<Record<string, { startDate: string; dueDate: string }>>({});
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [taskStartDate, setTaskStartDate] = useState("");
  const [taskDueDate, setTaskDueDate] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [assigneeId, setAssigneeId] = useState("");
  const [updateDraft, setUpdateDraft] = useState("");
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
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
      setProjectStartDate(dateInputValue(detail.project.startDate));
      setProjectDueDate(dateInputValue(detail.project.dueDate));
      setTaskDates(Object.fromEntries(taskResult.tasks.map((task) => [
        task.id,
        { startDate: dateInputValue(task.startDate), dueDate: dateInputValue(task.dueDate) },
      ])));
      const canViewUpdates = detail.project.approvalStatus === "APPROVED" && (
        detail.canManage || detail.project.members.some((member) => member.id === user?.id)
      );
      if (canViewUpdates) {
        const updateResult = await apiRequest<{ updates: ProjectUpdate[] }>(`/api/projects/${projectId}/updates`, token);
        setUpdates(updateResult.updates);
      } else {
        setUpdates([]);
      }
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  }, [projectId, token, user?.id]);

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
        body: {
          title, description, priority, assigneeId: assigneeId || null,
          startDate: taskStartDate || null, dueDate: taskDueDate || null,
        },
      });
      setTitle("");
      setDescription("");
      setTaskStartDate("");
      setTaskDueDate("");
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

  async function saveTimeline() {
    if (!token || !projectId) return;
    await perform(async () => {
      await apiRequest(`/api/projects/${projectId}/timeline`, token, {
        method: "PATCH",
        body: { startDate: projectStartDate || null, dueDate: projectDueDate || null },
      });
      setNotice("Project timeline saved.");
      await load();
    });
  }

  async function changeProjectRole(member: Employee) {
    if (!token || !projectId || !member.projectRole) return;
    const roleIndex = projectRoles.indexOf(member.projectRole);
    const nextRole = projectRoles[(roleIndex + 1) % projectRoles.length];
    await perform(async () => {
      await apiRequest(`/api/projects/${projectId}/members/${member.id}/role`, token, {
        method: "PATCH",
        body: { role: nextRole },
      });
      setNotice(`${member.name || member.email} is now ${nextRole.toLowerCase()}.`);
      await load();
    });
  }

  async function updateTask(task: Task, changes: { status?: string; startDate?: string | null; dueDate?: string | null }) {
    if (!token) return;
    await perform(async () => {
      await apiRequest(`/api/tasks/${task.id}/workflow`, token, { method: "PATCH", body: changes });
      setNotice("Task workflow updated.");
      await load();
    });
  }

  async function saveTaskSchedule(task: Task) {
    const dates = taskDates[task.id] ?? { startDate: "", dueDate: "" };
    if (dates.startDate && dates.dueDate && dates.startDate > dates.dueDate) {
      setError("Task start date must be on or before its due date.");
      return;
    }
    await updateTask(task, { startDate: dates.startDate || null, dueDate: dates.dueDate || null });
  }

  async function postUpdate() {
    if (!token || !projectId || !updateDraft.trim()) return;
    await perform(async () => {
      await apiRequest(`/api/projects/${projectId}/updates`, token, {
        method: "POST", body: { body: updateDraft },
      });
      setUpdateDraft("");
      setNotice("Project update posted.");
      await load();
    });
  }

  async function postComment(updateId: string) {
    if (!token || !commentDrafts[updateId]?.trim()) return;
    await perform(async () => {
      await apiRequest(`/api/project-updates/${updateId}/comments`, token, {
        method: "POST", body: { body: commentDrafts[updateId] },
      });
      setCommentDrafts((current) => ({ ...current, [updateId]: "" }));
      setNotice("Comment added.");
      await load();
    });
  }

  const canPostUpdates = project?.approvalStatus === "APPROVED" && (
    canManage || Boolean(project?.members.some((member) => member.id === user?.id))
  );
  const canManageWorkflow = canManage && project?.approvalStatus === "APPROVED";
  const completedTasks = tasks.filter((task) => task.status === "DONE").length;
  const percentComplete = tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0;
  const chartDateValues = [
    projectStartDate,
    projectDueDate,
    ...tasks.flatMap((task) => [dateInputValue(task.startDate), dateInputValue(task.dueDate)]),
  ].filter(Boolean).map((value) => Date.parse(`${value}T00:00:00Z`));
  const chartStart = chartDateValues.length ? Math.min(...chartDateValues) : 0;
  const chartDuration = chartDateValues.length ? Math.max(86400000, Math.max(...chartDateValues) - chartStart + 86400000) : 1;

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
        {project?.members.length ? project.members.map((member) => (
          <View key={member.id} style={{ gap: 4 }}>
            <Muted>{member.name || member.email}</Muted>
            {canManageWorkflow ? (
              <Pressable accessibilityRole="button" onPress={() => void changeProjectRole(member)}>
                <Text style={{ color: colors.primary, fontSize: 13 }}>Project role: {(member.projectRole || "CONTRIBUTOR").toLowerCase()} · tap to change</Text>
              </Pressable>
            ) : <Muted>Project role: {(member.projectRole || "CONTRIBUTOR").toLowerCase()}</Muted>}
          </View>
        )) : <Muted>No employees assigned yet.</Muted>}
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
        <Text style={uiStyles.label}>Project timeline</Text>
        <Muted>{projectStartDate || "Start date not set"} — {projectDueDate || "Target date not set"}</Muted>
        {canManageWorkflow ? (
          <>
            <Field label="Project start (YYYY-MM-DD)" value={projectStartDate} onChangeText={setProjectStartDate} placeholder="2026-07-01" />
            <Field label="Target date (YYYY-MM-DD)" value={projectDueDate} onChangeText={setProjectDueDate} placeholder="2026-09-30" />
            <ActionButton label="Save project timeline" onPress={() => void saveTimeline()} busy={busy} />
          </>
        ) : null}
        <Text style={uiStyles.label}>{percentComplete}% complete</Text>
        <Muted>{tasks.length} tasks · {completedTasks} completed · {tasks.filter((task) => task.status === "IN_PROGRESS").length} in progress · {tasks.filter((task) => task.dueDate && dateInputValue(task.dueDate) < dateInputValue(new Date().toISOString()) && task.status !== "DONE").length} overdue</Muted>
        <Text style={uiStyles.label}>Gantt chart</Text>
        {tasks.map((task) => {
          const hasTaskSchedule = Boolean(task.startDate || task.dueDate);
          const taskStartValue = dateInputValue(task.startDate) || (task.dueDate ? projectStartDate || dateInputValue(task.dueDate) : "");
          const taskStart = taskStartValue ? Date.parse(`${taskStartValue}T00:00:00Z`) : null;
          const taskEnd = task.dueDate ? Date.parse(`${dateInputValue(task.dueDate)}T00:00:00Z`) : taskStart;
          const left = !hasTaskSchedule || taskStart === null ? 0 : Math.max(0, ((taskStart - chartStart) / chartDuration) * 100);
          const width = !hasTaskSchedule || taskStart === null || taskEnd === null ? 0 : Math.max(4, ((taskEnd - taskStart + 86400000) / chartDuration) * 100);
          const barColor = task.status === "DONE" ? colors.success : task.status === "IN_PROGRESS" ? colors.accent : colors.primary;
          const dates = taskDates[task.id] ?? { startDate: "", dueDate: "" };
          return (
            <View key={`gantt-${task.id}`} style={{ gap: 6 }}>
              <Muted>{task.title} · {hasTaskSchedule ? `${dates.startDate || "No start"} → ${dates.dueDate || "No due date"}` : "Schedule not set"}</Muted>
              <View style={{ height: 10, borderRadius: 5, overflow: "hidden", backgroundColor: colors.surfaceMuted }}>
                {width > 0 ? <View style={{ position: "absolute", left: `${left}%`, width: `${Math.min(width, 100 - left)}%`, height: "100%", backgroundColor: barColor, borderRadius: 5 }} /> : null}
              </View>
            </View>
          );
        })}
        {!tasks.length ? <Muted>Add tasks to build the Gantt chart.</Muted> : null}
      </Card>
      <Card>
        <Text style={uiStyles.label}>Create task</Text>
        <Field label="Task title" value={title} onChangeText={setTitle} />
        <Field label="Description" value={description} onChangeText={setDescription} multiline />
        <Field label="Start date (YYYY-MM-DD)" value={taskStartDate} onChangeText={setTaskStartDate} placeholder="2026-07-01" />
        <Field label="Due date (YYYY-MM-DD)" value={taskDueDate} onChangeText={setTaskDueDate} placeholder="2026-07-15" />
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
          {task.approvalStatus === "APPROVED" && (canManageWorkflow || (canPostUpdates && task.assignee?.id === user?.id)) ? (
            <View style={{ gap: 8 }}>
              <Text style={uiStyles.label}>Workflow status</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {taskStatuses.map((status) => (
                  <Pressable
                    key={status}
                    accessibilityRole="button"
                    accessibilityState={{ selected: task.status === status }}
                    onPress={() => task.status !== status && void updateTask(task, { status })}
                    style={{ borderWidth: 1, borderColor: task.status === status ? colors.primary : colors.border, borderRadius: 14, paddingHorizontal: 9, paddingVertical: 5 }}
                  >
                    <Text style={{ color: task.status === status ? colors.primary : colors.muted, fontSize: 11 }}>{status.replace(/_/g, " ")}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
          {canManageWorkflow ? (
            <>
              <Field label="Task start (YYYY-MM-DD)" value={taskDates[task.id]?.startDate ?? ""} onChangeText={(value) => setTaskDates((current) => ({ ...current, [task.id]: { ...(current[task.id] ?? { startDate: "", dueDate: "" }), startDate: value } }))} placeholder="2026-07-01" />
              <Field label="Task due (YYYY-MM-DD)" value={taskDates[task.id]?.dueDate ?? ""} onChangeText={(value) => setTaskDates((current) => ({ ...current, [task.id]: { ...(current[task.id] ?? { startDate: "", dueDate: "" }), dueDate: value } }))} placeholder="2026-07-15" />
              <ActionButton label="Save task schedule" variant="secondary" onPress={() => void saveTaskSchedule(task)} busy={busy} />
            </>
          ) : null}
          {canManage && task.approvalStatus === "PENDING" ? (
            <ApprovalButtons onApprove={() => void decideApproval("task", task.id, "APPROVED")} onReject={() => void decideApproval("task", task.id, "REJECTED")} disabled={busy} />
          ) : null}
        </Card>
      ))}
      {!tasks.length ? <Muted>No tasks have been added to this project.</Muted> : null}
      {canPostUpdates ? (
        <>
          <Card>
            <Text style={uiStyles.label}>Project updates</Text>
            <Field label="Share progress or blockers" value={updateDraft} onChangeText={setUpdateDraft} multiline placeholder="What changed? What needs attention?" maxLength={5000} />
            <ActionButton label="Post update" onPress={() => void postUpdate()} busy={busy} disabled={!updateDraft.trim()} />
          </Card>
          {updates.map((update) => (
            <Card key={update.id}>
              <Text style={uiStyles.label}>{update.author.name || update.author.email}</Text>
              <Muted>{update.body}</Muted>
              <Muted>{new Date(update.createdAt).toLocaleString()}</Muted>
              {update.comments.map((comment) => (
                <View key={comment.id} style={{ borderLeftWidth: 2, borderLeftColor: colors.border, paddingLeft: 10, gap: 3 }}>
                  <Muted>{comment.body}</Muted>
                  <Muted>{comment.author.name || comment.author.email} · {new Date(comment.createdAt).toLocaleString()}</Muted>
                </View>
              ))}
              <Field
                label="Add a comment"
                value={commentDrafts[update.id] ?? ""}
                onChangeText={(value) => setCommentDrafts((current) => ({ ...current, [update.id]: value }))}
                maxLength={5000}
              />
              <ActionButton label="Comment" variant="secondary" onPress={() => void postComment(update.id)} busy={busy} disabled={!commentDrafts[update.id]?.trim()} />
            </Card>
          ))}
          {!updates.length ? <Muted>No project updates yet.</Muted> : null}
        </>
      ) : null}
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
