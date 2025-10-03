import { type NextRequest, NextResponse } from "next/server";
import { logger, type BaseLogData } from "../../../lib/logger";
import { logToFile } from "../../../lib/logger/server-only/logFileUtils";

// Add this helper function at the top of your file
function createResponse(data: any, status: number = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    },
  });
}

export async function POST(request: NextRequest) {
  let logData: BaseLogData | null = null;
  try {
    logData = (await request.json()) as BaseLogData;
  } catch (error: unknown) {}

  try {
    if (!logData) {
      throw new Error("An error occurred while parsing the log data");
    }

    // Validate the log data
    if (!logData.message || !logData.level) {
      return createResponse(
        { error: "Missing required fields: message and level" },
        400
      );
    }

    // Validate level is a valid log level
    if (!logger.logLevel.includes(logData.level)) {
      return createResponse({ error: "Invalid log level" }, 400);
    }

    // Check content length is not more than 200KB. This is to prevent abuse.
    const contentLength = request.headers.get("content-length");
    if (contentLength && parseInt(contentLength) > 1024 * 200) {
      return createResponse({ error: "Request body too large" }, 413);
    }

    // Forward the client log to the server-side logger (which sends to Slack)
    await logger.sendLogToExternalService({
      ...logData,
      details: {
        ...logData.details,
        userAgent: request.headers.get("user-agent") || "Unknown",
        url: request.headers.get("referer") || "Unknown",
        clientIp:
          request.headers.get("x-forwarded-for") ||
          request.headers.get("x-real-ip") ||
          "Unknown",
      },
    });

    return createResponse({ success: true });
  } catch (error: unknown) {
    // If something goes wrong, try to log to file
    const baseLogData: BaseLogData = logData || {
      timestamp: new Date().toISOString(),
      level: "error",
      message: "[CLIENT] Failed to send client log to server",
      details: {
        originalRequest: await request
          .text()
          .catch(() => "Unable to read request body"),
      },
    };

    logToFile(baseLogData, error);

    return createResponse(
      { error: "Failed to send client log. Attempted to log to file." },
      500
    );
  }
}
