import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { COLLECTIONS, Query, createDocument, listDocuments } from "../services/appwrite.js";

export function registerHabitsTools(server: McpServer) {

  // ─── get_habits_status ────────────────────────────────────────────────────

  server.tool(
    "get_habits_status",
    `Fetch all of the user's active habits from AtlasOS — including their name, frequency,
    difficulty level, and habit type (build vs break). Use this to check on consistency,
    nudge the user about due habits, or review their habit portfolio.`,
    {
      frequency: z
        .enum(["daily", "weekly", "monthly", "all"])
        .default("all")
        .describe("Filter habits by frequency. 'all' returns every habit."),
    },
    async (args) => {
      try {
        const queries: string[] = [Query.limit(100)];
        if (args.frequency !== "all") queries.push(Query.equal("frequency", args.frequency));

        const res = await listDocuments(COLLECTIONS.HABITS, queries);
        const habits = res.documents.map(h => ({
          id: h.$id,
          habitName: h.habitName,
          frequency: h.frequency,
          habitType: h.habitType,
          difficultyLevel: h.difficultyLevel,
          goal: h.goal,
          description: h.description,
        }));

        return {
          content: [{
            type: "text",
            text: JSON.stringify({ success: true, count: habits.length, habits }, null, 2)
          }]
        };
      } catch (err) {
        return { content: [{ type: "text", text: `Error fetching habits: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
      }
    }
  );

  // ─── log_habit_completion ─────────────────────────────────────────────────

  server.tool(
    "log_habit_completion",
    `Log a completed habit session into AtlasOS. Creates a habit_log entry with the date,
    actual duration, and optional reflection notes. Use this when the user says they completed
    a habit (e.g. "I just finished my morning run — log it").`,
    {
      habitId: z.string().describe("The Appwrite document ID of the habit to log."),
      date: z
        .string()
        .optional()
        .describe("ISO 8601 date-time string for when the habit was completed. Defaults to right now."),
      actualDurationMinutes: z
        .number()
        .int()
        .positive()
        .optional()
        .describe("How many minutes the habit actually took to complete."),
      notes: z
        .string()
        .optional()
        .describe("Reflection note or comment about this habit session."),
    },
    async (args) => {
      try {
        const payload = {
          habitId: args.habitId,
          date: args.date ?? new Date().toISOString(),
          completionStatus: "completed",
          notes: args.notes ?? null,
          actualDurationMinutes: args.actualDurationMinutes ?? null,
        };

        const doc = await createDocument(COLLECTIONS.HABIT_LOGS, payload);
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: true,
              logId: doc.$id,
              habitId: args.habitId,
              date: payload.date,
              message: `✅ Habit logged successfully — great work staying consistent!`
            }, null, 2)
          }]
        };
      } catch (err) {
        return { content: [{ type: "text", text: `Error logging habit: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
      }
    }
  );

  // ─── get_habit_logs ───────────────────────────────────────────────────────

  server.tool(
    "get_habit_logs",
    "Retrieve recent habit completion logs for a specific habit or all habits.",
    {
      habitId: z.string().optional().describe("Filter logs for a specific habit ID. If omitted, returns logs across all habits."),
      limit: z.number().int().min(1).max(50).default(14).describe("Number of recent logs to return. Default is 14 (last 2 weeks)."),
    },
    async (args) => {
      try {
        const queries = [Query.limit(args.limit), Query.orderDesc("date")];
        if (args.habitId) queries.push(Query.equal("habitId", args.habitId));

        const res = await listDocuments(COLLECTIONS.HABIT_LOGS, queries);
        const logs = res.documents.map(l => ({
          id: l.$id,
          habitId: l.habitId,
          date: l.date,
          completionStatus: l.completionStatus,
          actualDurationMinutes: l.actualDurationMinutes,
          notes: l.notes,
        }));

        return {
          content: [{
            type: "text",
            text: JSON.stringify({ success: true, count: logs.length, logs }, null, 2)
          }]
        };
      } catch (err) {
        return { content: [{ type: "text", text: `Error fetching habit logs: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
      }
    }
  );
}
