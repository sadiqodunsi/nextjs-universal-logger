type LogLevel = (typeof Logger.prototype.logLevel)[number];

type ErrorDetails = Record<string, any> & {
  slackChannel?: string;
};

type BaseLogData = {
  timestamp: string;
  level: LogLevel;
  message: string;
  details?: ErrorDetails;
  stack?: string;
  userAgent?: string;
  url?: string;
  referrer?: string;
};

type ErrorEntry = {
  level: LogLevel;
  message: string;
  error?: unknown;
  details?: ErrorDetails;
};

export class Logger {
  private isDevelopment = process.env.NODE_ENV === "development";
  private apiEndpoint = process.env.LOGGER_API_ENDPOINT || "/api/logs";
  public disableSlackLog = process.env.DISABLE_SLACK_LOG === "true";
  public logLevel = ["debug", "info", "warn", "error", "log"] as const;

  // Rate limiting properties
  private readonly maxRequestsPerSecond = Number(
    process.env.MAX_SLACK_REQUEST_PER_SECOND || 1
  );
  private readonly requestInterval = 1000 / this.maxRequestsPerSecond;
  private lastRequestTime = 0;
  private pendingRequests: BaseLogData[] = [];
  private isProcessingQueue = false;

  // Detect if we're in a browser environment
  private isClient(): boolean {
    return typeof window !== "undefined";
  }

  private getStack(stack?: string): string | undefined {
    if (!stack) stack = new Error().stack;
    return stack?.split("\n").slice(2, 6).join("\n");
  }

  private safeStringify(obj: any): string {
    try {
      return JSON.stringify(obj, null, 2);
    } catch (error) {
      return `[Unable to stringify: ${
        error instanceof Error ? error.message : String(error)
      }]`;
    }
  }

  private getLogData({
    level,
    message,
    error,
    details,
  }: ErrorEntry): BaseLogData {
    let stack: string | undefined;
    let newMessage: string = message;
    const enhancedDetails: Record<string, any> = {};

    // Safely merge details if they exist
    if (details && typeof details === "object") {
      Object.assign(enhancedDetails, details);
    }

    if (error instanceof Error) {
      if (newMessage && newMessage !== error.message) {
        newMessage = `${newMessage} | ${error.message}`;
      } else {
        newMessage = error.message;
      }
      stack = this.getStack(error.stack);
      // Enhance details with Error object information
      Object.assign(enhancedDetails, {
        errorName: error.name,
        errorMessage: error.message,
        errorType: "Error",
      });
      if (error.cause) {
        enhancedDetails.errorCause = error.cause;
      }
    } else if (error && typeof error === "object") {
      // Handle objects (like fetch errors, DOM exceptions, etc.)
      // Use object's stack if available, otherwise generate new one
      stack = this.getStack(
        "stack" in error && typeof error.stack === "string"
          ? error.stack
          : undefined
      );

      Object.assign(enhancedDetails, {
        errorType: "Object",
        errorKeys: Object.keys(error),
        errorString: this.safeStringify(error),
        errorConstructor: error.constructor?.name || "Unknown",
        errorHasStack: "stack" in error && typeof error.stack === "string",
      });
    } else if (error !== null && error !== undefined) {
      // Handle primitives
      stack = this.getStack();
      Object.assign(enhancedDetails, {
        errorType: typeof error,
        errorValue: String(error),
      });
    } else if (level !== "info") {
      stack = this.getStack();
    }

    const baseData: BaseLogData = {
      timestamp: new Date().toISOString(),
      level,
      message: this.isClient() ? `[CLIENT] ${newMessage}` : newMessage,
      details: enhancedDetails,
      stack,
    };

    // Add client-specific data if available
    if (this.isClient()) {
      baseData.userAgent =
        typeof navigator !== "undefined" ? navigator.userAgent : undefined;
      baseData.url =
        typeof window !== "undefined" ? window.location.href : undefined;
      baseData.referrer =
        typeof document !== "undefined" ? document.referrer : undefined;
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

  // Send log to Slack with rate limiting
  private async sendToSlack(logData: BaseLogData) {
    if (this.disableSlackLog) return;

    // Add to queue instead of sending immediately
    this.pendingRequests.push(logData);

    // Process queue if not already processing
    if (!this.isProcessingQueue) {
      this.processSlackQueue();
    }
  }

  // Process the Slack request queue with rate limiting
  private async processSlackQueue() {
    if (this.isProcessingQueue || this.pendingRequests.length === 0) return;

    this.isProcessingQueue = true;

    while (this.pendingRequests.length > 0) {
      const now = Date.now();
      const timeSinceLastRequest = now - this.lastRequestTime;

      // Wait if we need to respect the rate limit
      if (timeSinceLastRequest < this.requestInterval) {
        const waitTime = this.requestInterval - timeSinceLastRequest;
        await new Promise((resolve) => setTimeout(resolve, waitTime));
      }

      // Get the next request from queue
      const logData = this.pendingRequests.shift();
      if (logData) {
        await this.sendSlackRequest(logData);
        this.lastRequestTime = Date.now();
      }
    }

    this.isProcessingQueue = false;
  }

  // Actually send the request to Slack
  private async sendSlackRequest(logData: BaseLogData) {
    try {
      const webApiPostUrl = process.env.SLACK_WEB_API_POST_URL;
      const authToken = process.env.SLACK_AUTH_TOKEN;
      const channel =
        logData.details?.slackChannel || process.env.SLACK_LOG_CHANNEL || "";

      if (!webApiPostUrl) throw new Error("SLACK_WEB_API_POST_URL is not set");
      if (!authToken) throw new Error("SLACK_AUTH_TOKEN is not set");
      if (!channel) throw new Error("SLACK_LOG_CHANNEL is not set");

      const {
        timestamp,
        level,
        message,
        details: { slackChannel, ...details } = {},
        stack,
        userAgent,
        url,
        referrer,
      } = logData;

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
      if (userAgent || url || referrer) {
        const userContext: string[] = [];
        if (url) userContext.push(`*URL:* ${url}`);
        if (referrer) userContext.push(`*Referrer:* ${referrer}`);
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
            text: `*Additional Details:*\n\`\`\`${JSON.stringify(
              details,
              null,
              2
            )}\`\`\``,
          },
        });
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout

      const response = await fetch(webApiPostUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ channel, blocks }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(
          `Failed to send log to Slack: ${response.status} ${response.statusText}`
        );
      }
    } catch (error: unknown) {
      console.error("Slack logging failed:", logData, error);
    }
  }

  private async sendLogViaServer(logData: BaseLogData) {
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
        throw new Error(
          `Failed to send log to server: ${response.status} ${response.statusText}`
        );
      }
    } catch (error: unknown) {
      // Fallback to console if server logging fails
      console.error("Failed to send log to server");
    }
  }

  // Method that determines how to send log to external service
  // This is used when we are not in a client environment
  async sendLogToExternalService(logData: BaseLogData): Promise<void> {
    if (this.isClient()) return;

    // Send to Slack
    await this.sendToSlack(logData);
  }

  // Method that determines how to send log to external service
  private async saveLog(logData: BaseLogData): Promise<void> {
    if (logData.level === "debug") return;

    if (this.isClient()) {
      // We go through server to access server-only environment variables
      await this.sendLogViaServer(logData);
    } else {
      await this.sendLogToExternalService(logData);
    }
  }

  // Main tracking method that orchestrates the logging flow
  async track(data: ErrorEntry): Promise<void> {
    const logData = this.getLogData(data);

    // Always log to console in development
    this.logToConsole(logData);

    // Save log to external service
    await this.saveLog(logData);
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

// Export types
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

export const trackWarning = async (
  message: string,
  details?: Record<string, any>
) => {
  await logger.warn(message, details);
};

export const trackInfo = async (
  message: string,
  details?: Record<string, any>
) => {
  await logger.info(message, details);
};

export const trackDebug = async (
  message: string,
  details?: Record<string, any>
) => {
  await logger.debug(message, details);
};

export const trackLog = async (
  message: string,
  details?: Record<string, any>
) => {
  await logger.log(message, details);
};
