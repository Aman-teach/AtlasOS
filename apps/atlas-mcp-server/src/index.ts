import "dotenv/config";
import express, { type Express } from "express";
import cors from "cors";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import { registerAllTools, TOOL_COUNT } from "./tools/index.js";
import { registerResources } from "./resources/index.js";
import { registerPrompts } from "./prompts/index.js";
import { GEMINI_ADAPTER_VERSION } from "./adapters/gemini.js";

// ─── Validate required env vars ───────────────────────────────────────────────

const REQUIRED_ENV = ["APPWRITE_API_KEY", "GROQ_API_KEY"];
const missing = REQUIRED_ENV.filter(k => !process.env[k]);
if (missing.length > 0) {
  console.error(`❌ Missing required environment variables: ${missing.join(", ")}`);
  console.error(`   Copy .env.example to .env and fill in your values.`);
  process.exit(1);
}

// ─── Create Atlas MCP Server ──────────────────────────────────────────────────

const mcpServer = new McpServer({
  name: "AtlasOS-MCP-Server",
  version: "1.0.0",
});

// Register all tools, resources, and prompts
registerAllTools(mcpServer);
registerResources(mcpServer);
registerPrompts(mcpServer);

// ─── Express App ──────────────────────────────────────────────────────────────

const app: Express = express();
app.use(cors({ origin: "*" }));
app.use(express.json());

// ─── Optional API Key guard ───────────────────────────────────────────────────
// Set MCP_API_KEY in .env to protect the server in production.
app.use("/sse", (req, res, next) => {
  const mcpKey = process.env.MCP_API_KEY;
  if (!mcpKey) return next(); // No key configured — open access (local dev)
  const auth = req.headers.authorization;
  if (auth !== `Bearer ${mcpKey}`) {
    res.status(401).json({ error: "Unauthorized — invalid MCP_API_KEY" });
    return;
  }
  next();
});

// ─── Root & Health check endpoints ────────────────────────────────────────────

app.get("/", (_req, res) => {
  res.redirect("/health");
});

app.get("/health", (_req, res) => {
  res.json({
    status: "AtlasOS MCP Server is Online ✅",
    version: "1.0.0",
    geminiAdapterVersion: GEMINI_ADAPTER_VERSION,
    tools: TOOL_COUNT,
    resources: 5,
    prompts: 2,
    database: "Appwrite (atlas_os_db)",
    transport: "SSE (Server-Sent Events)",
    endpoints: {
      sse: "GET /sse",
      messages: "POST /messages",
      health: "GET /health",
    },
    timestamp: new Date().toISOString(),
  });
});

// ─── SSE transport (Google Spark connects here) ───────────────────────────────
// Each client connection gets its own SSEServerTransport instance.

const transports = new Map<string, SSEServerTransport>();

const handleSseConnection = async (req: express.Request, res: express.Response) => {
  console.log(`[MCP] New SSE connection from ${req.ip}`);
  // Use absolute HTTPS URL so Google Spark never fails relative URL resolution
  const proto = req.headers["x-forwarded-proto"] ?? req.protocol;
  const host = req.headers["x-forwarded-host"] ?? req.get("host");
  const baseUrl = `${proto}://${host}`;
  
  const transport = new SSEServerTransport(`${baseUrl}/messages`, res);
  transports.set(transport.sessionId, transport);

  res.on("close", () => {
    console.log(`[MCP] SSE connection closed: ${transport.sessionId}`);
    transports.delete(transport.sessionId);
  });

  await mcpServer.connect(transport);
};

app.get("/sse", handleSseConnection);
app.get("/mcp", handleSseConnection);

app.post("/messages", async (req, res) => {
  // Route message to the correct SSE transport session
  const sessionId = req.query["sessionId"] as string;
  const transport = transports.get(sessionId);

  if (!transport) {
    res.status(404).json({ error: `No active SSE session: ${sessionId}` });
    return;
  }

  await transport.handlePostMessage(req, res);
});

// ─── Start Server ─────────────────────────────────────────────────────────────

const PORT = parseInt(process.env.PORT ?? process.env.MCP_PORT ?? "3002", 10);
app.listen(PORT, () => {
  console.log(`\n🚀 AtlasOS MCP Server is Online!`);
  console.log(`   ├─ Port:       ${PORT}`);
  console.log(`   ├─ Health:     http://localhost:${PORT}/health`);
  console.log(`   ├─ SSE:        http://localhost:${PORT}/sse`);
  console.log(`   ├─ Messages:   http://localhost:${PORT}/messages`);
  console.log(`   ├─ Tools:      ${TOOL_COUNT} advanced personal intelligence tools`);
  console.log(`   ├─ Resources:  5 live Appwrite data feeds`);
  console.log(`   ├─ Prompts:    2 (Atlas Persona + Weekly Review)`);
  console.log(`   └─ Database:   Appwrite (atlas_os_db)\n`);
  console.log(`   🤖 Google Spark MCP URL: https://your-deployed-url.com/sse\n`);
});

export default app;
