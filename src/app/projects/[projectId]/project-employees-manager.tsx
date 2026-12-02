"use client";

import { FormEvent, useState } from "react";

type Employee = { id: string; name: string; email: string };

export function ProjectEmployeesManager({ projectId, employees }: { projectId: string; employees: Employee[] }) {
  const [employeeIds, setEmployeeIds] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/projects/${projectId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeIds }),
      });
      const result = await response.json().catch(() => null);

      if (!response.ok) {
        setError(result?.error === "FORBIDDEN"
          ? "Only organization admins can add active employees to this project."
          : "Unable to add employees. Refresh the page and try again.");
        return;
      }

      window.location.reload();
    } catch {
      setError("Unable to reach the server. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function toggleEmployee(employeeId: string) {
    setEmployeeIds((current) => current.includes(employeeId)
      ? current.filter((id) => id !== employeeId)
      : [...current, employeeId]);
  }

  if (employees.length === 0) {
    return <p className="mt-4 text-sm text-neutral-500">There are no additional active employees to add.</p>;
  }

  return (
    <form onSubmit={handleSubmit} className="mt-5 border-t border-[var(--line)] pt-5">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Add employees</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {employees.map((employee) => (
            <label key={employee.id} className="flex items-center gap-3 rounded-lg border border-[var(--line)] p-3 text-sm">
              <input
                type="checkbox"
                checked={employeeIds.includes(employee.id)}
                onChange={() => toggleEmployee(employee.id)}
              />
              <span>
                <strong className="block font-medium">{employee.name}</strong>
                <span className="text-xs text-neutral-500">{employee.email}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {error ? <p role="alert" className="mt-3 text-sm text-[var(--danger)]">{error}</p> : null}
      <button
        type="submit"
        disabled={isSubmitting || employeeIds.length === 0}
        className="btn-primary mt-4 disabled:opacity-50"
      >
        {isSubmitting ? "Adding employees..." : "Add selected employees"}
      </button>
    </form>
  );
}
