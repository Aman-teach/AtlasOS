import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { COLLECTIONS, Query, createDocument, listDocuments } from "../services/appwrite.js";

export function registerFocusSessionsTools(server: McpServer) {

  // ─── get_focus_sessions ───────────────────────────────────────────────────

  server.tool(
    "get_focus_sessions",
    `Retrieve recent Pomodoro focus sessions from AtlasOS. Each session includes the linked
    task, planned minutes, actual minutes completed, and start time. Use this to understand
    the user's deep work patterns, calculate total focused time, and assess productivity trends.`,
    {
      limit: z
        .number()
        .int()
        .min(1)
        .max(100)
        .default(20)
        .describe("Number of recent focus sessions to fetch. Default is 20."),
      sinceDate: z
        .string()
        .optional()
        .describe("ISO 8601 date string. If provided, only returns sessions after this date (e.g. '2026-07-24' for the last week)."),
      taskId: z
        .string()
        .optional()
        .describe("Filter sessions for a specific task ID."),
    },
    async (args) => {
      try {
        const queries = [Query.limit(args.limit), Query.orderDesc("startedAt")];
        if (args.sinceDate) queries.push(Query.greaterThanEqual("startedAt", args.sinceDate));
        if (args.taskId) queries.push(Query.equal("taskId", args.taskId));

        const res = await listDocuments(COLLECTIONS.FOCUS_SESSIONS, queries);

        let totalActualMin = 0;
        const sessions = res.documents.map(s => {
          totalActualMin += s.actualMin ?? s.plannedMin ?? 0;
          return {
            id: s.$id,
            taskId: s.taskId,
            startedAt: s.startedAt,
            plannedMin: s.plannedMin,
            actualMin: s.actualMin,
            completed: s.completed ?? false,
            mood: s.mood ?? null,
          };
        });

        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: true,
              count: sessions.length,
              totalActualMin,
              totalActualHours: Math.round((totalActualMin / 60) * 10) / 10,
              sessions,
            }, null, 2)
          }]
        };
      } catch (err) {
        return { content: [{ type: "text", text: `Error fetching focus sessions: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
      }
    }
  );

  // ─── log_focus_session ────────────────────────────────────────────────────

  server.tool(
    "log_focus_session",
    `Log a completed or manually recorded Pomodoro focus session into AtlasOS.
    Use this when the user reports completing a focus block (e.g. "I just did a 45-minute
    deep work session on the product spec — log it").`,
    {
      taskId: z.string().describe("The Appwrite document ID of the task worked on during this session."),
      plannedMin: z
        .number()
        .int()
        .positive()
        .describe("How many minutes were planned for this session (e.g. 25 for a standard Pomodoro)."),
      actualMin: z
        .number()
        .int()
        .positive()
        .optional()
        .describe("How many minutes were actually spent. Defaults to plannedMin if not provided."),
      startedAt: z
        .string()
        .optional()
        .describe("ISO 8601 datetime when the session started. Defaults to now minus plannedMin."),
      completed: z
        .boolean()
        .default(true)
        .describe("Whether the session was fully completed. Defaults to true."),
      mood: z
        .enum(["focused", "distracted", "flow", "tired", "neutral"])
        .optional()
        .describe("Optional mood/energy state during the session."),
    },
    async (args) => {
      try {
        const startedAt = args.startedAt ?? new Date(Date.now() - (args.plannedMin * 60 * 1000)).toISOString();
        const payload = {
          taskId: args.taskId,
          plannedMin: args.plannedMin,
          actualMin: args.actualMin ?? args.plannedMin,
          startedAt,
          completed: args.completed,
          mood: args.mood ?? null,
        };

        const doc = await createDocument(COLLECTIONS.FOCUS_SESSIONS, payload);
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: true,
              sessionId: doc.$id,
              taskId: args.taskId,
              actualMin: payload.actualMin,
              message: `✅ Focus session logged — ${payload.actualMin} minutes of deep work recorded! 🔥`
            }, null, 2)
          }]
        };
      } catch (err) {
        return { content: [{ type: "text", text: `Error logging focus session: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
      }
    }
  );
}
