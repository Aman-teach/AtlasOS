import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { COLLECTIONS, Query, createDocument, listDocuments } from "../services/appwrite.js";

export function registerCapturesTools(server: McpServer) {

  // ─── capture_thought ──────────────────────────────────────────────────────

  server.tool(
    "capture_thought",
    `Save a raw thought, idea, voice note, or observation into AtlasOS captures.
    This is the primary "brain dump" tool — the user's original words are sacred and never
    altered. Use this when the user wants to quickly capture something without losing it.
    Examples: "capture this idea: build a habit streak widget", "log this thought: I need
    to rethink my morning routine".`,
    {
      content: z
        .string()
        .describe("The raw thought, idea, voice note, or observation to capture. Preserve exact wording."),
      type: z
        .enum(["idea", "decision", "lesson", "insight", "voice_note", "observation", "general"])
        .default("general")
        .describe("The type of capture. Helps Atlas categorize and surface it later."),
      tags: z
        .array(z.string())
        .optional()
        .describe("Optional tag names or IDs to associate with this capture."),
      importance: z
        .number()
        .int()
        .min(0)
        .max(100)
        .optional()
        .describe("Importance score 0–100. Decisions and lessons score higher (60–90). Ideas vary (30–70)."),
      linkedTaskId: z
        .string()
        .optional()
        .describe("Optional task ID if this thought is related to a specific task."),
      linkedGoalId: z
        .string()
        .optional()
        .describe("Optional goal ID if this thought is related to a specific goal."),
    },
    async (args) => {
      try {
        const payload: Record<string, unknown> = {
          content: args.content,
          type: args.type,
          importance: args.importance ?? 50,
          tags: args.tags ?? [],
          linkedTaskId: args.linkedTaskId ?? null,
          linkedGoalId: args.linkedGoalId ?? null,
          capturedAt: new Date().toISOString(),
        };

        const doc = await createDocument(COLLECTIONS.CAPTURES, payload);
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: true,
              captureId: doc.$id,
              type: args.type,
              importance: payload.importance,
              message: `✅ Thought captured! "${args.content.substring(0, 80)}${args.content.length > 80 ? "…" : ""}"`
            }, null, 2)
          }]
        };
      } catch (err) {
        return { content: [{ type: "text", text: `Error capturing thought: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
      }
    }
  );

  // ─── list_recent_captures ─────────────────────────────────────────────────

  server.tool(
    "list_recent_captures",
    `Retrieve the user's most recent captures and thought logs from AtlasOS.
    Use this to recall recent ideas, decisions, or observations before giving advice.
    Respects the "Understanding over storage" pillar — read before recommending.`,
    {
      type: z
        .enum(["idea", "decision", "lesson", "insight", "voice_note", "observation", "general", "all"])
        .default("all")
        .describe("Filter by capture type. 'all' returns every type."),
      limit: z
        .number()
        .int()
        .min(1)
        .max(50)
        .default(10)
        .describe("Number of recent captures to return."),
      minImportance: z
        .number()
        .int()
        .min(0)
        .max(100)
        .default(0)
        .describe("Minimum importance score filter. Use 60+ to surface only significant captures."),
    },
    async (args) => {
      try {
        const queries = [
          Query.limit(args.limit),
          Query.orderDesc("capturedAt"),
          Query.greaterThanEqual("importance", args.minImportance),
        ];
        if (args.type !== "all") queries.push(Query.equal("type", args.type));

        const res = await listDocuments(COLLECTIONS.CAPTURES, queries);
        const captures = res.documents.map(c => ({
          id: c.$id,
          content: c.content,
          type: c.type,
          importance: c.importance,
          capturedAt: c.capturedAt,
          tags: c.tags,
        }));

        return {
          content: [{
            type: "text",
            text: JSON.stringify({ success: true, count: captures.length, captures }, null, 2)
          }]
        };
      } catch (err) {
        return { content: [{ type: "text", text: `Error listing captures: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
      }
    }
  );
}
