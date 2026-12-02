"use client";

import { FormEvent, useState } from "react";

export function TaskCreateForm({ projectId }: { projectId: string }) {
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [startDate, setStartDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    const response = await fetch(`/api/projects/${projectId}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        priority,
        startDate: startDate || null,
        dueDate: dueDate || null,
      }),
    });

    if (!response.ok) {
      setError("Unable to create task.");
      setIsSubmitting(false);
      return;
    }

    setTitle("");
    setIsSubmitting(false);
    window.location.reload();
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <input
        required
        minLength={2}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="What needs to be done?"
        className="field min-w-0 flex-1"
      />
      <select
        value={priority}
        onChange={(event) => setPriority(event.target.value)}
        className="field"
      >
        <option value="LOW">Low priority</option>
        <option value="MEDIUM">Medium priority</option>
        <option value="HIGH">High priority</option>
        <option value="URGENT">Urgent</option>
      </select>
      <label className="grid gap-1 text-sm text-neutral-600">
        Start date
        <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="field" />
      </label>
      <label className="grid gap-1 text-sm text-neutral-600">
        Due date
        <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} className="field" />
      </label>
      <button
        disabled={isSubmitting}
        className="btn-primary disabled:opacity-50"
      >
        {isSubmitting ? "Adding..." : "Add task"}
      </button>
      {error ? <p className="text-sm text-red-400 sm:absolute">{error}</p> : null}
    </form>
  );
}
