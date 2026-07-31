import "dotenv/config";
import express, { type Express } from "express";
import cors from "cors";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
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

// ─── MCP Server Factory ───────────────────────────────────────────────────────
// McpServer.connect() can only be called ONCE per instance.
// In stateless mode, we create a fresh McpServer + transport per HTTP request.
// This is the correct pattern from the MCP SDK docs for stateless servers.

function createMcpServer(): McpServer {
  const server = new McpServer({
    name: "AtlasOS-MCP-Server",
    version: "1.0.0",
  });
  registerAllTools(server);
  registerResources(server);
  registerPrompts(server);
  return server;
}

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

// ─── OAuth Discovery (Gemini Spark requires this before connecting) ───────────
// Gemini hits /.well-known/oauth-authorization-server on the server host first.
// Without valid OAuth metadata, it shows "could not be reached" immediately.

const BASE_URL = process.env.SERVER_BASE_URL ?? "https://atlasos-mcp-server.onrender.com";

app.get("/.well-known/oauth-authorization-server", (_req, res) => {
  res.json({
    issuer: BASE_URL,
    authorization_endpoint: `${BASE_URL}/oauth/authorize`,
    token_endpoint: `${BASE_URL}/oauth/token`,
    registration_endpoint: `${BASE_URL}/oauth/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code"],
    code_challenge_methods_supported: ["S256"],
    scopes_supported: ["mcp"],
  });
});

app.get("/.well-known/openid-configuration", (_req, res) => {
  res.json({
    issuer: BASE_URL,
    authorization_endpoint: `${BASE_URL}/oauth/authorize`,
    token_endpoint: `${BASE_URL}/oauth/token`,
    registration_endpoint: `${BASE_URL}/oauth/register`,
    response_types_supported: ["code"],
  });
});

// ─── Stub OAuth endpoints (no real auth, Gemini just needs them to exist) ─────
app.post("/oauth/register", (_req, res) => {
  // Dynamic Client Registration stub — Gemini registers itself here
  res.json({
    client_id: "gemini-spark-client",
    client_secret: "not-required",
    redirect_uris: [],
    grant_types: ["authorization_code"],
  });
});

app.get("/oauth/authorize", (req, res) => {
  // Immediately redirect back with an authorization code (no real auth needed
  // since the MCP tools don't hold private user data beyond our own Appwrite DB)
  const redirectUri = req.query["redirect_uri"] as string;
  const state = req.query["state"] as string;
  if (!redirectUri) {
    res.status(400).send("Missing redirect_uri");
    return;
  }
  const separator = redirectUri.includes("?") ? "&" : "?";
  res.redirect(`${redirectUri}${separator}code=atlas-auth-code&state=${state ?? ""}`);
});

app.post("/oauth/token", (_req, res) => {
  // Issue a static bearer token — we don't enforce auth on MCP endpoints
  res.json({
    access_token: "atlas-mcp-open-access-token",
    token_type: "Bearer",
    expires_in: 86400,
    scope: "mcp",
  });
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

// ─── Stateless MCP request handler (Google Spark connects here) ───────────────
// Each request gets a FRESH McpServer + StreamableHTTPServerTransport instance.
// This is required because McpServer.connect() can only be called once per instance.

const handleMcpRequest = async (req: express.Request, res: express.Response) => {
  console.log(`[MCP] ${req.method} ${req.url} from ${req.ip}`);
  try {
    const server = createMcpServer();
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });
    // Clean up when the request finishes
    res.on("close", async () => {
      await transport.close();
      await server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error(`[MCP] Error handling ${req.method} ${req.url}:`, error);
    if (!res.headersSent) {
      res.status(500).json({ error: "Internal MCP Server Error" });
    }
  }
};

// Mount on all standard MCP endpoint paths for both GET (SSE stream) and POST (JSON-RPC)
app.all("/sse", handleMcpRequest);
app.all("/mcp", handleMcpRequest);
app.all("/messages", handleMcpRequest);
app.all("/api/mcp", handleMcpRequest);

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
