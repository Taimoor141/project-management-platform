"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

type ProjectOrganization = {
  id: string;
  name: string;
  employees: { id: string; name: string; email: string }[];
};

export function ProjectCreateForm({ organizations }: { organizations: ProjectOrganization[] }) {
  const router = useRouter();
  const [organizationId, setOrganizationId] = useState(organizations[0]?.id ?? "");
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [description, setDescription] = useState("");
  const [employeeIds, setEmployeeIds] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const selectedOrganization = organizations.find((organization) => organization.id === organizationId);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/organizations/${organizationId}/projects`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, key, description, employeeIds }),
      });
      const result = await response.json().catch(() => null);

      if (!response.ok) {
        setError(result?.error === "FORBIDDEN"
          ? "You can only add active employees from an organization you manage."
          : "Unable to create the project. Check the project details and try again.");
        return;
      }

      router.push(`/projects/${result.project.id}`);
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

  return (
    <form onSubmit={handleSubmit} className="mt-5 grid gap-4 md:grid-cols-2">
      <div>
        <label htmlFor="project-organization" className="mb-1.5 block text-sm font-medium">Organization</label>
        <select
          id="project-organization"
          required
          value={organizationId}
          onChange={(event) => {
            setOrganizationId(event.target.value);
            setEmployeeIds([]);
          }}
          className="field w-full"
        >
          {organizations.map((organization) => (
            <option key={organization.id} value={organization.id}>{organization.name}</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="project-name" className="mb-1.5 block text-sm font-medium">Project name</label>
        <input
          id="project-name"
          required
          minLength={2}
          maxLength={100}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Website redesign"
          className="field w-full"
        />
      </div>
      <div>
        <label htmlFor="project-key" className="mb-1.5 block text-sm font-medium">Project key</label>
        <input
          id="project-key"
          required
          minLength={2}
          maxLength={10}
          value={key}
          onChange={(event) => setKey(event.target.value.toUpperCase())}
          placeholder="e.g. WEB"
          className="field w-full font-mono"
        />
        <p className="mt-1 text-xs text-neutral-500">Used to identify this project alongside task work.</p>
      </div>
      <div className="md:col-span-2">
        <label htmlFor="project-scope" className="mb-1.5 block text-sm font-medium">Scope and goals</label>
        <textarea
          id="project-scope"
          required
          minLength={10}
          maxLength={5000}
          rows={4}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Describe the outcomes, boundaries, and expected deliverables."
          className="field w-full"
        />
      </div>
      <fieldset className="md:col-span-2">
        <legend className="mb-2 text-sm font-medium">Employees on this project</legend>
        {selectedOrganization?.employees.length ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {selectedOrganization.employees.map((employee) => (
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
        ) : (
          <p className="text-sm text-neutral-500">There are no active employees in this organization yet.</p>
        )}
      </fieldset>
      {error ? <p role="alert" className="text-sm text-[var(--danger)] md:col-span-2">{error}</p> : null}
      <div className="md:col-span-2">
        <button type="submit" disabled={isSubmitting} className="btn-primary disabled:opacity-50">
          {isSubmitting ? "Creating project..." : "Create project"}
        </button>
      </div>
    </form>
  );
}
