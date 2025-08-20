import { logToFile } from "@/lib/logger/server-only/logFileUtils";

type LogLevel = (typeof Logger.prototype.logLevel)[number];

type ErrorDetails = Record<string, any>;

type BaseLogData = {
  timestamp: string;
  level: LogLevel;
  message: string;
  details?: ErrorDetails;
  stack?: string;
  userAgent?: string;
  url?: string;
};

type ErrorEntry = {
  level: LogLevel;
  message: string;
  error?: unknown;
  details?: ErrorDetails;
};

export class Logger {
  private isDevelopment = process.env.NODE_ENV === "development";
  private isProduction = process.env.NODE_ENV !== "production";
  private apiEndpoint = process.env.LOGGER_API_ENDPOINT || "/api/logs";
  public logLevel = ["debug", "info", "warn", "error", "log"] as const;

  // Detect if we're in a browser environment
  private isClient(): boolean {
    return typeof window !== "undefined";
  }

  private getStack(stack?: string): string | undefined {
    if (!stack) stack = new Error().stack;
    return stack?.split("\n").slice(2, 6).join("\n");
  }

  public getLogData({ level, message, error, details }: ErrorEntry): BaseLogData {
    let stack: string | undefined;

    if (error instanceof Error) {
      stack = this.getStack(error.stack);
    } else if (
      error &&
      typeof error === "object" &&
      "stack" in error &&
      typeof error.stack === "string"
    ) {
      stack = this.getStack(error.stack);
    } else {
      stack = this.getStack();
    }

    const baseData: BaseLogData = {
      timestamp: new Date().toISOString(),
      level,
      message: this.isClient() ? `[CLIENT] ${message}` : message,
      details,
      stack,
    };

    // Add client-specific data if available
    if (this.isClient()) {
      baseData.userAgent = typeof navigator !== "undefined" ? navigator.userAgent : undefined;
      baseData.url = typeof window !== "undefined" ? window.location.href : undefined;
    }

    return baseData;
  }

  private logToConsole(logData: BaseLogData) {
    if (this.isDevelopment) {
      switch (logData.level) {
        case "error":
          console.error(logData);
          break;
        case "warn":
          console.warn(logData);
          break;
        case "info":
          console.info(logData);
          break;
        case "debug":
          console.debug(logData);
          break;
        default:
          console.log(logData);
      }
    }
  }

  public async sendToSlack(logData: BaseLogData) {
    try {
      const webhookUrl = process.env.SLACK_WEBHOOK_URL;
      if (!webhookUrl) throw new Error("SLACK_WEBHOOK_URL is not set");

      const { timestamp, level, message, details, stack, userAgent, url } = logData;

      const emoji = {
        error: "🚨",
        warn: "⚠️",
        info: "ℹ️",
        debug: "🐛",
        log: "💬",
      }[level];

      // Enhanced Slack message with better formatting
      const text = `${emoji} *${level.toUpperCase()}* - ${message}\n`;
      const blocks = [
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: `${text}*Timestamp:* ${timestamp}`,
          },
        },
      ];

      // Add additional context if available
      if (userAgent || url) {
        const userContext = [];
        if (url) userContext.push(`*URL:* ${url}`);
        if (userAgent) userContext.push(`*User Agent:* ${userAgent}`);

        blocks.push({
          type: "section",
          text: {
            type: "mrkdwn",
            text: userContext.join("\n"),
          },
        });
      }

      // Add stack trace
      if (stack) {
        blocks.push({
          type: "section",
          text: {
            type: "mrkdwn",
            text: `*Stack Trace:*\n\`\`\`${stack}\`\`\``,
          },
        });
      }

      // Add additional details
      if (details && Object.keys(details).length > 0) {
        blocks.push({
          type: "section",
          text: {
            type: "mrkdwn",
            text: `*Additional Details:*\n\`\`\`${JSON.stringify(details, null, 2)}\`\`\``,
          },
        });
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout

      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ blocks }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`Failed to send log to Slack: ${response.status} ${response.statusText}`);
      }
    } catch (error: unknown) {
      await logToFile(logData, error);
    }
  }

  private async sendToSlackViaServer(logData: BaseLogData) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout

      const response = await fetch(this.apiEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(logData),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`Failed to send log to server: ${response.status} ${response.statusText}`);
      }
    } catch (error: unknown) {
      // Fallback to console if server logging fails
      console.error("Failed to send log to server:", error);
      console.log("Original log data:", logData);
    }
  }

  // Method that determines how to send log to external service
  private async sendToExternalService(logData: BaseLogData): Promise<void> {
    if (this.isProduction && logData.level !== "debug") {
      if (this.isClient()) {
        // We go through server because we don't want to reveal
        // process.env.SLACK_WEBHOOK_URL to the client
        await this.sendToSlackViaServer(logData);
      } else {
        await this.sendToSlack(logData);
      }
    }
  }

  // Main tracking method that orchestrates the logging flow
  async track(data: ErrorEntry) {
    const logData = this.getLogData(data);

    // Always log to console in development
    this.logToConsole(logData);

    // Send to external service
    await this.sendToExternalService(logData);
  }

  // Convenience methods
  async error(message: string, error?: unknown, details?: ErrorDetails) {
    return await this.track({ level: "error", message, error, details });
  }

  async warn(message: string, details?: ErrorDetails) {
    return await this.track({ level: "warn", message, details });
  }

  async info(message: string, details?: ErrorDetails) {
    return await this.track({ level: "info", message, details });
  }

  async debug(message: string, details?: ErrorDetails) {
    return await this.track({ level: "debug", message, details });
  }

  async log(message: string, details?: ErrorDetails) {
    return await this.track({ level: "log", message, details });
  }
}

// Export types for use in other files
export type { LogLevel, ErrorDetails, BaseLogData, ErrorEntry };

// Create a singleton instance
export const logger = new Logger();

// Export convenience functions
export const trackError = async (
  message: string,
  error?: unknown,
  details?: Record<string, any>
) => {
  await logger.error(message, error, details);
};

export const trackWarning = async (message: string, details?: Record<string, any>) => {
  await logger.warn(message, details);
};

export const trackInfo = async (message: string, details?: Record<string, any>) => {
  await logger.info(message, details);
};

export const trackDebug = async (message: string, details?: Record<string, any>) => {
  await logger.debug(message, details);
};

export const trackLog = async (message: string, details?: Record<string, any>) => {
  await logger.log(message, details);
};
