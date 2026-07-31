/**
 * Gemini / Google Spark Adapter
 *
 * This module documents the Gemini-specific conventions applied throughout
 * the AtlasOS MCP server. Google Spark uses the same MCP protocol, so there
 * is no runtime wrapping needed — the optimizations are baked into how we
 * write our tool descriptions, return values, and resource URIs.
 *
 * Conventions followed for Google Spark compatibility:
 *
 * 1. Tool descriptions are written in imperative, instruction-style language
 *    so that Gemini's function-calling engine selects them reliably.
 *
 * 2. All tool responses return a single "text" content item containing a
 *    JSON string. This is the most reliable format for Gemini to parse and
 *    render as a structured card.
 *
 * 3. Resources use atlas:// URI scheme with clean path segments so that
 *    Gemini Spark can render them as clickable citation chips.
 *
 * 4. Error responses set `isError: true` and return a plain string message
 *    so that Gemini understands what went wrong and can retry or recover.
 *
 * 5. All tools include a "message" field in their success response — a
 *    human-readable confirmation that Gemini can surface directly in chat.
 *
 * 6. Zod schemas use `.describe()` on every field so that Gemini's
 *    function-calling engine generates correct argument values.
 */

export const GEMINI_ADAPTER_VERSION = "1.0.0";
export const GEMINI_ADAPTER_NOTES = [
  "SSE transport via GET /sse — compatible with Google Spark Connected Apps.",
  "JSON-RPC messages via POST /messages.",
  "All responses include human-readable 'message' field for Gemini chat rendering.",
  "Resource URIs follow atlas://domain/path pattern for Spark citation cards.",
];
