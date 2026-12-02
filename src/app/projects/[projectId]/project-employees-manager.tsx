"use client";

import { FormEvent, useState } from "react";

type ProjectRole = "LEAD" | "CONTRIBUTOR" | "REVIEWER";
type Employee = { id: string; name: string; email: string };
type AssignedEmployee = Employee & { projectRole: ProjectRole };

const roleLabels: Record<ProjectRole, string> = {
  LEAD: "Project lead",
  CONTRIBUTOR: "Contributor",
  REVIEWER: "Reviewer",
};

export function ProjectEmployeesManager({
  projectId,
  employees,
  assignedEmployees,
}: {
  projectId: string;
  employees: Employee[];
  assignedEmployees: AssignedEmployee[];
}) {
  const [employeeIds, setEmployeeIds] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [roleError, setRoleError] = useState("");
  const [savingRoleFor, setSavingRoleFor] = useState<string | null>(null);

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

  async function changeRole(employeeId: string, role: ProjectRole) {
    setRoleError("");
    setSavingRoleFor(employeeId);
    try {
      const response = await fetch(`/api/projects/${projectId}/members/${employeeId}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        setRoleError(result?.error === "FORBIDDEN"
          ? "Only organization admins can assign project roles."
          : "Unable to update this project role.");
        return;
      }

      window.location.reload();
    } catch {
      setRoleError("Unable to reach the server. Try again.");
    } finally {
      setSavingRoleFor(null);
    }
  }

  return (
    <div className="mt-5 border-t border-[var(--line)] pt-5">
      {assignedEmployees.length ? (
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Assign project roles</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {assignedEmployees.map((employee) => (
              <label key={employee.id} className="grid gap-2 rounded-lg border border-[var(--line)] p-3 text-sm">
                <span>
                  <strong className="block font-medium">{employee.name}</strong>
                  <span className="text-xs text-neutral-500">{employee.email}</span>
                </span>
                <select
                  aria-label={`Project role for ${employee.name}`}
                  value={employee.projectRole}
                  disabled={savingRoleFor === employee.id}
                  onChange={(event) => void changeRole(employee.id, event.target.value as ProjectRole)}
                  className="field"
                >
                  {Object.entries(roleLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            ))}
          </div>
          {roleError ? <p role="alert" className="mt-3 text-sm text-[var(--danger)]">{roleError}</p> : null}
        </fieldset>
      ) : null}
      {employees.length ? (
        <form onSubmit={handleSubmit} className={assignedEmployees.length ? "mt-5 border-t border-[var(--line)] pt-5" : ""}>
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
      ) : <p className="mt-4 text-sm text-neutral-500">There are no additional active employees to add.</p>}
    </div>
  );
}
