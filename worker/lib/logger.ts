export type LogLevel = "info" | "warn" | "error";

export type LogContext = {
  requestId: string;
  method: string;
  path: string;
};

function serializeError(error: unknown): Record<string, unknown> {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
    };
  }

  return { message: "Unknown error" };
}

export class RequestLogger {
  public constructor(private readonly context: LogContext) {}

  public info(message: string, data: Record<string, unknown> = {}): void {
    this.write("info", message, data);
  }

  public warn(message: string, data: Record<string, unknown> = {}): void {
    this.write("warn", message, data);
  }

  public error(message: string, error: unknown): void {
    this.write("error", message, serializeError(error));
  }

  private write(
    level: LogLevel,
    message: string,
    data: Record<string, unknown>,
  ): void {
    const entry = JSON.stringify({
      timestamp: new Date().toISOString(),
      level,
      message,
      ...this.context,
      ...data,
    });

    if (level === "error") {
      console.error(entry);
      return;
    }

    if (level === "warn") {
      console.warn(entry);
      return;
    }

    console.info(entry);
  }
}
