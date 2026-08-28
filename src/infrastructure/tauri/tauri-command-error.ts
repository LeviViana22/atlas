interface TauriCommandError {
  code?: string;
  message?: string;
}

export function toTauriCommandError(error: unknown, fallback: string): Error {
  if (error instanceof Error) return error;
  if (typeof error === "string") return new Error(error);
  if (error && typeof error === "object" && "message" in error) {
    return new Error(String((error as TauriCommandError).message));
  }
  return new Error(fallback);
}
