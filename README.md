# Next.js Universal Logger

A production-ready, universal logging system for Next.js applications that automatically routes logs to Slack while maintaining security and providing comprehensive error tracking across both client and server environments.

**Created by [Sadiq Odunsi](https://sadiqodunsi.com)**

**🚀 Zero Configuration Required - Everything Included!**

## 🚀 Features

- **Universal Usage**: Works seamlessly in client components, server components, API routes, and anywhere else
- **Automatic Environment Detection**: Automatically detects client vs server environment and routes logs accordingly
- **Secure Slack Integration**: Uses Slack Web API with bot tokens, never exposes credentials to clients
- **Rate Limiting**: Built-in request queue with configurable rate limiting to prevent Slack API abuse
- **Multi-Channel Support**: Route logs to different Slack channels per log entry
- **Rich Context**: Includes user agent, URL, stack traces, and custom details
- **Automatic Fallbacks**: Gracefully handles logging failures with file logging and console fallbacks
- **Production Ready**: Includes log rotation, size limits, and proper error handling
- **TypeScript Support**: Full type safety with comprehensive type definitions
- **Complete Solution**: Includes both logger code AND required API route - no additional setup needed!
- **Configurable**: Disable Slack logging, adjust rate limits, and customize all behavior

## 📁 What You Get

```
nextjs-universal-logger/
├── src/
│   ├── app/
│   │   └── api/
│   │       └── logs/
│   │           └── route.ts      # ✅ API route already included!
│   └── lib/
│       └── logger/               # ✅ Complete logger implementation
│           ├── index.ts
│           ├── logger.ts
│           └── server-only/
│               └── logFileUtils.ts
├── .env.example                  # ✅ Environment variables template
└── README.md
```

## 🔧 Quick Setup (2 Steps!)

### 1. Get the Code

```bash
# Clone this repo
git clone https://github.com/sadiqodunsi/nextjs-universal-logger.git

# Copy the entire src folder to your project
cp -r nextjs-universal-logger/src your-project/
```

### 2. Set Environment Variables

```bash
# Copy the example file
cp .env.example .env.local

# Edit .env.local with your Slack credentials
SLACK_WEB_API_POST_URL=https://slack.com/api/chat.postMessage
SLACK_AUTH_TOKEN=xoxb-your-slack-bot-token-here
SLACK_LOG_CHANNEL="channel ID"
```

**That's it!** 🎉 The API route is already set up at `src/app/api/logs/route.ts`.

### Slack Bot Setup

To use the Slack integration, you'll need to create a Slack app and get a bot token:

1. **Create a Slack App**:

   - Go to [api.slack.com/apps](https://api.slack.com/apps)
   - Click "Create New App" → "From scratch"
   - Name your app and select your workspace

2. **Configure Bot Permissions**:

   - Go to "OAuth & Permissions" in your app settings
   - Add these scopes:
     - `chat:write` - Send messages to channels
     - `chat:write.public` - Send messages to channels the app isn't a member of
   - Install the app to your workspace

3. **Get Your Bot Token**:

   - Copy the "Bot User OAuth Token" (starts with `xoxb-`)
   - Add it to your `.env.local` file

4. **Invite Bot to Channels**:
   - Invite your bot to the channels where you want logs to appear
   - Use `#channel-name` format in your environment variables

## 💻 Start Using Immediately

```typescript
import { trackError, trackInfo } from "@/lib/logger";

// Start logging right away!
await trackInfo("App started successfully");
```

## 🔧 Configuration Options

### Environment Variables

| Variable                       | Default        | Description                                 |
| ------------------------------ | -------------- | ------------------------------------------- |
| `SLACK_WEB_API_POST_URL`       | Required       | Slack Web API endpoint for posting messages |
| `SLACK_AUTH_TOKEN`             | Required       | Your Slack bot token (xoxb-...)             |
| `SLACK_LOG_CHANNEL`            | Required       | Default Slack channel for logs              |
| `DISABLE_SLACK_LOG`            | `false`        | Set to `true` to disable Slack logging      |
| `MAX_SLACK_REQUEST_PER_SECOND` | `1`            | Rate limit for Slack API requests           |
| `LOG_FILE`                     | `logs/app.log` | Path to log file                            |
| `LOGGER_API_ENDPOINT`          | `/api/logs`    | API endpoint for client logs                |
| `NODE_ENV`                     | `development`  | Environment detection                       |

### Log Levels

The logger supports 5 log levels:

- `error` - Critical errors requiring immediate attention
- `warn` - Warnings that should be investigated
- `info` - General information about application flow
- `debug` - Detailed debugging information
- `log` - General logging (alias for info)

## 🚀 New Features

### Multi-Channel Support

Route logs to different Slack channels on a per-log basis:

```typescript
// Send to specific channel
await trackError("Payment failed", error, {
  slackChannel: "#payments-channel-id",
  userEmail: "user@email.com",
  amount: 99.99,
});

// Send to alerts channel
await trackWarning("High memory usage", {
  slackChannel: "#alerts-channel-id",
  memoryUsage: process.memoryUsage(),
});
```

### Rate Limiting

Built-in request queue prevents Slack API rate limit issues:

```typescript
// Configure rate limiting in .env.local
MAX_SLACK_REQUEST_PER_SECOND = 2; // Allow 2 requests per second

// Disable Slack logging entirely
DISABLE_SLACK_LOG = true;
```

### Enhanced Slack Integration

- Uses Slack Web API instead of webhooks for better reliability
- Rich message formatting with emojis and structured blocks
- Automatic retry and fallback mechanisms
- Configurable timeouts and error handling

## 💻 Usage

### Basic Usage (Recommended)

```typescript
import { trackError, trackInfo, trackWarning } from "@/lib/logger";

// Error logging with context
try {
  // Some operation
} catch (error) {
  await trackError("User login failed", error, {
    operation: "user-login",
    userEmail: "user@email.com",
  });
}

// Info logging
await trackInfo("User logged in successfully", {
  userEmail: "user@email.com",
  method: "email",
  timestamp: new Date().toISOString(),
});

// Warning logging
await trackWarning("User attempted restricted action", {
  action: "delete-profile",
  resource: "user-profile",
  userEmail: "user@email.com",
});
```

### Advanced Usage with Logger Instance

```typescript
import { logger } from "@/lib/logger";

// Using the logger instance directly
await logger.error("Something went wrong", error, {
  component: "LoginForm",
  userEmail: "user@email.com",
  sessionId: "sess_456",
});

await logger.warn("High memory usage detected", {
  memoryUsage: process.memoryUsage(),
  threshold: "80%",
});

await logger.debug("API request details", {
  endpoint: "/api/users",
  method: "POST",
  requestId: "req_789",
});
```

### In React Components

```typescript
export function MyComponent() {
  const handleClick = async () => {
    try {
      const result = await apiCall();
      await trackInfo("API call successful", {
        endpoint: "/api/data",
        result: result.status,
      });
    } catch (error) {
      await trackError("API call failed", error, {
        endpoint: "/api/data",
        userEmail: "user@email.com",
        retryCount: 3,
      });
    }
  };

  return <button onClick={handleClick}>Click me</button>;
}
```

### In API Routes

```typescript
export async function POST(request: NextRequest) {
  try {
    const data = await request.json();
    // Process data...
    await trackInfo("Data processed successfully", {
      recordCount: data.length,
      endpoint: "/api/process",
      processingTime: "150ms",
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    await trackError("Failed to process data", error, {
      endpoint: "/api/process",
      requestBody: data,
    });
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
```

### In Server Actions

```typescript
"use server";

import { trackError, trackInfo } from "@/lib/logger";

export async function createUser(formData: FormData) {
  try {
    // User creation logic...
    await trackInfo("User created successfully", {
      userEmail: formData.get("email"),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    await trackError("Failed to create user", error, {
      email: formData.get("email"),
      formData: Object.fromEntries(formData),
    });
    throw error;
  }
}
```

## 🏗️ Architecture

The logging system uses a clean, single-class approach with intelligent routing and advanced features:

- **`Logger`** - Main class that handles all logging operations
  - **Environment Detection**: Automatically detects client vs server environment
  - **Smart Routing**:
    - Client-side: Sends logs to API endpoint (`/api/logs`)
    - Server-side: Sends directly to Slack via Web API
  - **Rate Limiting**: Built-in request queue with configurable rate limits
  - **Multi-Channel Support**: Route logs to different Slack channels per entry
  - **Fallback Handling**: Falls back to file logging if Slack fails
  - **Console Logging**: Development-only console output
  - **Configurable**: Disable Slack logging, adjust rate limits, customize behavior

### How It Works

1. **Client Environment**:

   - Logs are sent to `/api/logs` endpoint (already included!)
   - API route forwards to server-side logger
   - Server-side logger processes through rate-limited queue
   - Server-side logger sends to Slack via Web API
   - Fallback to file logging if needed

2. **Server Environment**:

   - Logs are processed through rate-limited request queue
   - Logs are sent directly to Slack via Web API
   - Multi-channel support allows routing to specific channels
   - Fallback to file logging if Slack fails
   - Automatic log rotation and size management

3. **Rate Limiting**:

   - Built-in request queue prevents API rate limit violations
   - Configurable requests per second limit
   - Automatic queuing and processing of pending requests
   - Graceful handling of high-volume logging scenarios

4. **Security**:
   - Slack bot token never exposed to client
   - Client logs go through secure API endpoint
   - Request size limits prevent abuse
   - Environment-based configuration

## 📊 What Gets Logged

### All Logs Include:

- **Timestamp**: ISO 8601 formatted timestamp
- **Log Level**: error, warn, info, debug, or log
- **Message**: Human-readable log message
- **Stack Trace**: Automatic stack trace generation (first 4 lines)
- **Additional Details**: Custom context data

### Client Logs Also Include:

- **User Agent**: Browser/device information
- **Current URL**: Page where the log occurred
- **Client IP**: IP address (via API route)

### Server Logs Also Include:

- **Environment**: Server context information
- **Process Details**: Memory usage, etc. (if provided)

## 🔒 Security Features

- **Client-side logs** are sent to your secure API endpoint (`/api/logs`)
- **Server-side logs** go directly to Slack via Web API
- **Slack bot token** is never exposed to the client
- **Request size limits** prevent abuse (200KB max)
- **Input validation** ensures only valid log data is processed
- **Error handling** prevents information leakage
- **Rate limiting** prevents API abuse and ensures reliable delivery
- **Environment-based configuration** keeps sensitive data secure

## 📈 Production Features

- **Log Rotation**: Automatic rotation when files exceed 3MB (configurable)
- **Size Management**: Configurable log file paths and sizes
- **Error Recovery**: Graceful fallbacks when external services fail
- **Performance**: 10-second timeout on external requests
- **Rate Limiting**: Built-in request queue prevents API abuse
- **Multi-Channel Support**: Route different types of logs to appropriate channels
- **Configurable**: Disable Slack logging, adjust rate limits, customize behavior
- **Monitoring**: Comprehensive error tracking and alerting

## 🎯 Best Practices

1. **Use descriptive messages**: "User authentication failed" instead of "Error occurred"
2. **Include relevant context**: Add user email, component name, action details
3. **Don't log sensitive data**: Avoid logging passwords, tokens, or PII
4. **Use appropriate levels**:
   - `error`: Something broke that needs immediate attention
   - `warn`: Something unexpected but not critical
   - `info`: Normal operations and user actions
   - `debug`: Detailed information for development
   - `log`: General logging (same as info)
5. **Handle async operations**: Always await logging calls in async functions
6. **Provide meaningful details**: Include relevant IDs, timestamps, and context

## 🚨 Error Handling

The logger gracefully handles failures with comprehensive error recovery:

- **Slack Unavailable**: Logs are written to local files with automatic rotation
- **Client Logging Fails**: Falls back to console logging
- **Network Timeouts**: 10-second timeout prevents hanging requests
- **File System Issues**: Silent failure in production, console logging in development
- **API Route Failures**: Automatic fallback to file logging
- **Rate Limit Exceeded**: Built-in queue prevents API abuse and ensures delivery
- **Slack API Errors**: Detailed error logging with fallback to file system
- **Invalid Log Data**: Input validation prevents malformed requests

## 📝 Examples

### Error Tracking

```typescript
// Simple error
await trackError("Database connection failed", error);

// Error with context
await trackError("User payment failed", paymentError, {
  userEmail: "user@email.com",
  amount: 99.99,
  paymentMethod: "credit_card",
  transactionId: "txn_456",
});

// Error with specific Slack channel
await trackError("Critical system failure", error, {
  slackChannel: "#critical-alerts-channel-id",
  system: "payment-processor",
  severity: "critical",
});
```

### Performance Monitoring

```typescript
const startTime = Date.now();
try {
  const result = await expensiveOperation();
  await trackInfo("Operation completed", {
    operation: "data-processing",
    duration: Date.now() - startTime,
    resultSize: result.length,
  });
} catch (error) {
  await trackError("Operation failed", error, {
    operation: "data-processing",
    duration: Date.now() - startTime,
  });
}
```

### User Activity Tracking

```typescript
await trackInfo("User action performed", {
  action: "file_upload",
  userEmail: "user@email.com",
  fileSize: file.size,
  fileType: file.type,
  timestamp: new Date().toISOString(),
});
```

### Multi-Channel Logging Examples

```typescript
// Route different types of logs to appropriate channels
await trackError("Payment processing failed", error, {
  slackChannel: "#payments-channel-id",
  transactionId: "txn_123",
  amount: 99.99,
});

await trackWarning("High server load detected", {
  slackChannel: "#infrastructure-channel-id",
  cpuUsage: "85%",
  memoryUsage: "90%",
});

await trackInfo("User registration completed", {
  slackChannel: "#user-activity-channel-id",
  userEmail: "newuser@example.com",
  registrationMethod: "email",
});

await trackDebug("API request details", {
  slackChannel: "#debug-logs-channel-id",
  endpoint: "/api/users",
  method: "POST",
  responseTime: "150ms",
});
```

## 🚀 Why This Logger is Different

Unlike other logging packages that only provide the library:

✅ **Complete Solution**: Logger code + API route included  
✅ **Zero Setup**: Copy `src` folder and start logging  
✅ **Production Ready**: Log rotation, fallbacks, security  
✅ **Next.js Native**: Follows Next.js conventions exactly  
✅ **TypeScript First**: Full type safety out of the box  
✅ **Rate Limited**: Built-in request queue prevents API abuse  
✅ **Multi-Channel**: Route logs to different Slack channels  
✅ **Slack Web API**: Modern, reliable integration with rich formatting  
✅ **Configurable**: Disable features, adjust limits, customize behavior

## 🤝 Contributing

This logger is designed to be simple yet powerful. If you find it useful, feel free to:

1. Star the repository
2. Report issues or bugs
3. Suggest improvements
4. Submit pull requests

## 📄 License

This project is open source and available under the [MIT License](LICENSE).

---

**Built with ❤️ for the Next.js community**

---

**Author**: [Sadiq Odunsi](https://sadiqodunsi.com)  
**Website**: [https://sadiqodunsi.com](https://sadiqodunsi.com)
