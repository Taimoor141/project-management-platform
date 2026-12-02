"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type WorkflowTask = {
  id: string;
  title: string;
  status: string;
  priority: string;
  startDate: string | null;
  dueDate: string | null;
  assignee: { id: string; name: string | null } | null;
};

type ProjectUpdateComment = {
  id: string;
  body: string;
  createdAt: string;
  author: { name: string | null; email: string };
};

type ProjectUpdate = {
  id: string;
  body: string;
  createdAt: string;
  author: { name: string | null; email: string };
  comments: ProjectUpdateComment[];
};

const workflowStatuses = ["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"];

function dateInputValue(value: string | Date | null) {
  return value ? new Date(value).toISOString().slice(0, 10) : "";
}

function dateLabel(value: string | null) {
  return value ? new Date(value).toLocaleDateString() : "Not scheduled";
}

function dateToDay(value: string) {
  return new Date(`${value}T00:00:00.000Z`).getTime();
}

export function ProjectWorkflow({
  projectId,
  initialStartDate,
  initialDueDate,
  initialTasks,
  canManage,
  canPostUpdates,
  currentUserId,
}: {
  projectId: string;
  initialStartDate: string | null;
  initialDueDate: string | null;
  initialTasks: WorkflowTask[];
  canManage: boolean;
  canPostUpdates: boolean;
  currentUserId: string;
}) {
  const [startDate, setStartDate] = useState(dateInputValue(initialStartDate));
  const [dueDate, setDueDate] = useState(dateInputValue(initialDueDate));
  const [tasks, setTasks] = useState(initialTasks);
  const [updates, setUpdates] = useState<ProjectUpdate[]>([]);
  const [newUpdate, setNewUpdate] = useState("");
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  const progress = useMemo(() => {
    const done = tasks.filter((task) => task.status === "DONE").length;
    const inProgress = tasks.filter((task) => task.status === "IN_PROGRESS").length;
    const today = dateInputValue(new Date());
    const overdue = tasks.filter((task) => task.dueDate && dateInputValue(task.dueDate) < today && task.status !== "DONE").length;
    return { done, inProgress, overdue, percent: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
  }, [tasks]);

  const chartRange = useMemo(() => {
    const dates = [
      ...(startDate ? [dateToDay(startDate)] : []),
      ...(dueDate ? [dateToDay(dueDate)] : []),
      ...tasks.flatMap((task) => [
        ...(task.startDate ? [dateToDay(dateInputValue(task.startDate))] : []),
        ...(task.dueDate ? [dateToDay(dateInputValue(task.dueDate))] : []),
      ]),
    ];
    if (!dates.length) return null;
    const start = Math.min(...dates);
    const end = Math.max(...dates);
    return { start, duration: Math.max(1, end - start + 86400000) };
  }, [dueDate, startDate, tasks]);

  async function send(path: string, method: string, body: unknown) {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const response = await fetch(path, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok) throw new Error(result?.error ?? "Request failed");
    return result;
  }

  async function saveTimeline(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSaving(true);
    try {
      await send(`/api/projects/${projectId}/timeline`, "PATCH", {
        startDate: startDate || null,
        dueDate: dueDate || null,
      });
      setNotice("Project timeline saved.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save the project timeline.");
    } finally {
      setSaving(false);
    }
  }

  async function changeTaskStatus(taskId: string, status: string) {
    setError("");
    setNotice("");
    try {
      const { task } = await send(`/api/tasks/${taskId}/workflow`, "PATCH", { status });
      setTasks((current) => current.map((item) => item.id === taskId ? { ...item, status: task.status } : item));
      setNotice("Task workflow updated.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update the task workflow.");
    }
  }

  async function changeTaskDate(task: WorkflowTask, field: "startDate" | "dueDate", value: string) {
    const nextStart = field === "startDate" ? value : dateInputValue(task.startDate);
    const nextDue = field === "dueDate" ? value : dateInputValue(task.dueDate);
    if (nextStart && nextDue && nextStart > nextDue) {
      setError("Task start date must be on or before its due date.");
      return;
    }
    setError("");
    setNotice("");
    try {
      const { task: saved } = await send(`/api/tasks/${task.id}/workflow`, "PATCH", { [field]: value || null });
      setTasks((current) => current.map((item) => item.id === task.id ? {
        ...item,
        startDate: saved.startDate,
        dueDate: saved.dueDate,
      } : item));
      setNotice("Task schedule updated.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update the task schedule.");
    }
  }

  useEffect(() => {
    if (!canPostUpdates) return;
    let active = true;
    fetch(`/api/projects/${projectId}/updates`)
      .then(async (response) => {
        const result = await response.json().catch(() => null);
        if (!response.ok) throw new Error(result?.error ?? "Unable to load project updates.");
        if (active) setUpdates(result.updates);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Unable to load project updates.");
      });
    return () => { active = false; };
  }, [canPostUpdates, projectId]);

  async function postUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newUpdate.trim()) return;
    setError("");
    setNotice("");
    try {
      const { update } = await send(`/api/projects/${projectId}/updates`, "POST", { body: newUpdate });
      setUpdates((current) => [update, ...current]);
      setNewUpdate("");
      setNotice("Project update posted.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to post the project update.");
    }
  }

  async function postComment(event: FormEvent<HTMLFormElement>, updateId: string) {
    event.preventDefault();
    const body = commentDrafts[updateId]?.trim();
    if (!body) return;
    setError("");
    try {
      const { comment } = await send(`/api/project-updates/${updateId}/comments`, "POST", { body });
      setUpdates((current) => current.map((update) => update.id === updateId
        ? { ...update, comments: [...update.comments, comment] }
        : update));
      setCommentDrafts((current) => ({ ...current, [updateId]: "" }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to add the comment.");
    }
  }

  return (
    <div className="mt-5 grid gap-5">
      <section className="surface p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="eyebrow">Project planning</p>
            <h2 className="mt-2 text-lg font-semibold">Timeline & progress</h2>
          </div>
          <span className="rounded-full bg-[var(--surface-muted)] px-3 py-1 text-sm font-medium">{progress.percent}% complete</span>
        </div>

        {canManage ? (
          <form onSubmit={saveTimeline} className="mt-4 flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-sm">
              <span className="font-medium">Project start</span>
              <input className="field" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="font-medium">Target date</span>
              <input className="field" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
            </label>
            <button className="btn-primary" type="submit" disabled={saving}>{saving ? "Saving..." : "Save timeline"}</button>
          </form>
        ) : (
          <p className="mt-3 text-sm text-neutral-500">
            {dateLabel(startDate || null)} to {dateLabel(dueDate || null)}
          </p>
        )}

        <div className="mt-5 grid gap-3 sm:grid-cols-4">
          <ProgressMetric label="Tasks" value={tasks.length} />
          <ProgressMetric label="Completed" value={progress.done} />
          <ProgressMetric label="In progress" value={progress.inProgress} />
          <ProgressMetric label="Overdue" value={progress.overdue} />
        </div>

        <div className="mt-5 h-2 overflow-hidden rounded-full bg-[var(--surface-muted)]" aria-label={`${progress.percent}% complete`}>
          <div className="h-full rounded-full bg-[var(--brand)] transition-all" style={{ width: `${progress.percent}%` }} />
        </div>

        <h3 className="mt-6 font-semibold">Gantt chart</h3>
        {!tasks.length ? <p className="empty-copy mt-3">Add tasks to build the project schedule.</p> : (
          <div className="mt-3 grid gap-3">
            {tasks.map((task) => {
              const hasTaskSchedule = Boolean(task.startDate || task.dueDate);
              const taskStartValue = task.startDate || (task.dueDate ? startDate || task.dueDate : null);
              const taskStart = taskStartValue ? dateToDay(dateInputValue(taskStartValue)) : null;
              const taskEnd = task.dueDate ? dateToDay(dateInputValue(task.dueDate)) : taskStart;
              const left = chartRange && hasTaskSchedule && taskStart !== null
                ? Math.max(0, ((taskStart - chartRange.start) / chartRange.duration) * 100)
                : 0;
              const width = chartRange && hasTaskSchedule && taskStart !== null && taskEnd !== null
                ? Math.max(3, ((taskEnd - taskStart + 86400000) / chartRange.duration) * 100)
                : 0;
              return (
                <article key={task.id} className="grid gap-2 rounded-lg border border-[var(--line)] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-sm">{task.title}</strong>
                    <span className="text-xs text-neutral-500">{task.assignee?.name ?? "Unassigned"}</span>
                  </div>
                  <div className="relative h-3 rounded bg-[var(--surface-muted)]">
                    {width > 0 ? (
                      <div
                        className={`absolute h-full rounded ${task.status === "DONE" ? "bg-emerald-500" : task.status === "IN_PROGRESS" ? "bg-amber-500" : task.status === "IN_REVIEW" ? "bg-blue-500" : "bg-[var(--brand)]"}`}
                        style={{ left: `${left}%`, width: `${Math.min(width, 100 - left)}%` }}
                        title={`${dateLabel(task.startDate)} - ${dateLabel(task.dueDate)}`}
                      />
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                    {canManage ? (
                      <>
                        <label className="flex items-center gap-1">Start
                          <input aria-label={`${task.title} start date`} className="field py-1" type="date" value={dateInputValue(task.startDate)} onChange={(event) => void changeTaskDate(task, "startDate", event.target.value)} />
                        </label>
                        <label className="flex items-center gap-1">Due
                          <input aria-label={`${task.title} due date`} className="field py-1" type="date" value={dateInputValue(task.dueDate)} onChange={(event) => void changeTaskDate(task, "dueDate", event.target.value)} />
                        </label>
                      </>
                    ) : <span>{hasTaskSchedule ? `${dateLabel(task.startDate)} - ${dateLabel(task.dueDate)}` : "Schedule not set"}</span>}
                    <label className="ml-auto flex items-center gap-1">
                      Workflow
                      <select className="field py-1" value={task.status} disabled={!canManage && (!canPostUpdates || task.assignee?.id !== currentUserId)} onChange={(event) => void changeTaskStatus(task.id, event.target.value)} aria-label={`${task.title} workflow status`}>
                        {workflowStatuses.map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}
                      </select>
                    </label>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {canPostUpdates ? (
        <section className="surface p-6">
          <p className="eyebrow">Team communication</p>
          <h2 className="mt-2 text-lg font-semibold">Project updates & comments</h2>
          <form onSubmit={postUpdate} className="mt-4 grid gap-3">
            <label className="grid gap-1 text-sm">
              <span className="font-medium">Share a project update</span>
              <textarea className="field min-h-24" value={newUpdate} maxLength={5000} onChange={(event) => setNewUpdate(event.target.value)} placeholder="Progress, blockers, or important decisions..." />
            </label>
            <button className="btn-primary justify-self-start" type="submit" disabled={!newUpdate.trim()}>Post update</button>
          </form>

          <div className="mt-5 grid gap-4">
            {updates.map((update) => (
              <article key={update.id} className="rounded-lg border border-[var(--line)] p-4">
                <p className="whitespace-pre-wrap text-sm leading-6">{update.body}</p>
                <p className="mt-2 text-xs text-neutral-500">
                  {update.author.name || update.author.email} · {new Date(update.createdAt).toLocaleString()}
                </p>
                {update.comments.map((comment) => (
                  <div key={comment.id} className="ml-3 mt-3 border-l-2 border-[var(--line)] pl-3">
                    <p className="whitespace-pre-wrap text-sm">{comment.body}</p>
                    <p className="mt-1 text-xs text-neutral-500">{comment.author.name || comment.author.email} · {new Date(comment.createdAt).toLocaleString()}</p>
                  </div>
                ))}
                <form onSubmit={(event) => void postComment(event, update.id)} className="mt-4 flex flex-wrap gap-2">
                  <input
                    className="field min-w-48 flex-1"
                    aria-label={`Comment on update by ${update.author.name || update.author.email}`}
                    value={commentDrafts[update.id] ?? ""}
                    maxLength={5000}
                    onChange={(event) => setCommentDrafts((current) => ({ ...current, [update.id]: event.target.value }))}
                    placeholder="Add a comment..."
                  />
                  <button className="btn-secondary" type="submit" disabled={!commentDrafts[update.id]?.trim()}>Comment</button>
                </form>
              </article>
            ))}
            {updates.length === 0 ? <p className="empty-copy">No updates yet. Post the first one.</p> : null}
          </div>
        </section>
      ) : null}

      {error ? <p role="alert" className="text-sm text-[var(--danger)]">{error}</p> : null}
      {notice ? <p role="status" className="text-sm text-[var(--brand)]">{notice}</p> : null}
    </div>
  );
}

function ProgressMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-[var(--line)] p-3">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
    </div>
  );
}
