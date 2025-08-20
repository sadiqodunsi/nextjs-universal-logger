"use server";

import fs from "fs";
import { type BaseLogData } from "@/lib/logger";

const stringifyLogData = (logData: BaseLogData): string => {
  let message = `${logData.timestamp} [${logData.level.toUpperCase()}] ${logData.message}\n`;
  if (logData.details) {
    message += `Details: ${JSON.stringify(logData.details, null, 2)}\n`;
  }
  if (logData.stack) {
    message += `Stack Trace:\n${logData.stack}\n\n`;
  }
  return message;
};

// This file will only be imported in server contexts
export const logToFile = async (logData: BaseLogData, error?: unknown) => {
  try {
    const logFile = process.env.LOG_FILE || "logs/app.log";

    if (error && error instanceof Error) {
      logData.message = `${logData.message} | sendToSlack Error: ${error.message}`;
    }

    const logEntry = stringifyLogData(logData);

    // Ensure the log directory exists
    const logDir = logFile.substring(0, logFile.lastIndexOf("/"));
    if (logDir && !fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }

    // Check if log file exists, if not create it
    if (!fs.existsSync(logFile)) {
      fs.writeFileSync(logFile, "");
    }

    // Add rotation logic for large log files
    const stats = fs.statSync(logFile);
    const maxSize = 10 * 1024 * 1024; // 10MB

    if (stats.size > maxSize) {
      const backupFile = `${logFile}.${new Date().toISOString().split("T")[0]}.log`;
      fs.renameSync(logFile, backupFile);
    }

    fs.appendFileSync(logFile, logEntry);
  } catch (fileError: unknown) {
    // silently fail in production but log to console in development
    if (process.env.NODE_ENV === "development") {
      console.error("File logging failed:", logData, error, fileError);
    }
  }
};
