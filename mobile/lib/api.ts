export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

const apiBaseUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, "");

export async function apiRequest<T>(
  path: string,
  token?: string | null,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  if (!apiBaseUrl) {
    throw new Error("Set EXPO_PUBLIC_API_URL to the address of your ProjectFlow server.");
  }

  const headers: Record<string, string> = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: options.method ?? "GET",
    headers,
    ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
  });

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const errorCode =
      typeof payload === "object" && payload !== null && "error" in payload && typeof payload.error === "string"
        ? payload.error
        : `HTTP_${response.status}`;
    throw new ApiError(errorCode, response.status);
  }
  return payload as T;
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const messages: Record<string, string> = {
      UNAUTHORIZED: "Your session expired. Please sign in again.",
      FORBIDDEN: "You do not have permission to do that.",
      NOT_FOUND: "That item is no longer available.",
      INVALID_CREDENTIALS: "The email, password, or organization code is incorrect.",
      EMAIL_ALREADY_REGISTERED: "An account already uses that email address.",
      SLUG_TAKEN: "That organization URL is already in use.",
      INVALID_PROJECT: "Check the project details and try again.",
      INVALID_TASK: "Check the task details and try again.",
      INVALID_TASK_DATE_RANGE: "A task start date must be on or before its due date.",
      INVALID_TIMELINE: "The project start date must be on or before its target date.",
      INVALID_WORKFLOW_UPDATE: "Check the task workflow details and try again.",
      INVALID_ACCOUNT: "Check the employee details and try again.",
      INVALID_CHANNEL: "Check the channel details and try again.",
      CURRENT_PASSWORD_INVALID: "Your current password is incorrect.",
    };
    return messages[error.message] ?? `Request failed (${error.status}): ${error.message}`;
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}
