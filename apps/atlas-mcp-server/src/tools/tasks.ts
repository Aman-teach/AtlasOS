import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { COLLECTIONS, Query, createDocument, listDocuments } from "../services/appwrite.js";

export function registerTasksTools(server: McpServer) {

  // ─── create_smart_task ────────────────────────────────────────────────────

  server.tool(
    "create_smart_task",
    `Create a new task in AtlasOS with full Pomodoro metadata, priority, leverage score,
    subtasks, and optional tag/life area linkage. This is the primary way to add
    any work item, goal step, or project task into the user's workspace.`,
    {
      title: z.string().describe("The task title. Use a clear verb + noun format, e.g. 'Draft product proposal'."),
      notes: z.string().optional().describe("Additional context or notes for the task."),
      priority: z
        .enum(["high", "medium", "low"])
        .default("medium")
        .describe("Task priority. Default is medium."),
      estimateMin: z
        .number()
        .int()
        .positive()
        .optional()
        .describe("Estimated total minutes to complete the task (e.g. 90 for a 90-minute task)."),
      defaultFocusMin: z
        .number()
        .int()
        .positive()
        .optional()
        .describe("Minutes per Pomodoro focus session. Defaults to 25 if not provided."),
      leverageScore: z
        .number()
        .int()
        .min(0)
        .max(100)
        .default(50)
        .describe("How high-leverage is this task? 0–100. 80+ = critical needle-mover."),
      scheduledFor: z
        .string()
        .optional()
        .describe("ISO 8601 date string for when to schedule this task, e.g. '2026-08-01'."),
      dueDate: z
        .string()
        .optional()
        .describe("ISO 8601 date-time string for the task deadline."),
      subtasks: z
        .array(z.object({ title: z.string(), done: z.boolean().default(false) }))
        .optional()
        .describe("List of subtask objects with title and completion state."),
      tagIds: z
        .array(z.string())
        .optional()
        .describe("Array of Appwrite tag document IDs to link to the task."),
      lifeAreaId: z
        .string()
        .optional()
        .describe("The Appwrite ID of the life area this task belongs to (e.g. Career, Health)."),
    },
    async (args) => {
      try {
        // Compute Pomodoro session count from estimate
        const focusMin = args.defaultFocusMin ?? (args.estimateMin && args.estimateMin <= 30 ? args.estimateMin : 25);
        const sessionCount = args.estimateMin ? Math.ceil(args.estimateMin / focusMin) : undefined;

        // Build notes with subtasks and extras encoded in Atlas format
        let finalNotes = args.notes ?? "";
        if (args.subtasks && args.subtasks.length > 0) {
          const subtasksJson = JSON.stringify(args.subtasks);
          finalNotes = finalNotes + (finalNotes ? "\n\n" : "") + `<!--ATLAS_SUBTASKS:${subtasksJson}-->`;
        }
        if (args.estimateMin || focusMin) {
          const extrasJson = JSON.stringify({
            estimateMin: args.estimateMin ?? null,
            defaultFocusMin: focusMin,
            sessionCount: sessionCount ?? null,
            sessionDurationMin: focusMin,
          });
          finalNotes = finalNotes + (finalNotes ? "\n\n" : "") + `<!--ATLAS_EXTRAS:${extrasJson}-->`;
        }

        // Build tagIds — include life area as a special "lifeAreaId:xxx" entry
        const finalTagIds: string[] = [...(args.tagIds ?? [])];
        if (args.lifeAreaId) finalTagIds.push(`lifeAreaId:${args.lifeAreaId}`);

        const payload: Record<string, unknown> = {
          title: args.title,
          notes: finalNotes || null,
          status: "todo",
          priority: args.priority,
          leverageScore: args.leverageScore,
          estimateMin: args.estimateMin ?? null,
          tagIds: finalTagIds,
          scheduledFor: args.scheduledFor ?? null,
          dueDate: args.dueDate ?? null,
        };

        const doc = await createDocument(COLLECTIONS.TASKS, payload);
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: true,
              taskId: doc.$id,
              title: args.title,
              priority: args.priority,
              leverageScore: args.leverageScore,
              estimateMin: args.estimateMin,
              sessionCount,
              message: `✅ Task "${args.title}" created successfully in AtlasOS!`
            }, null, 2)
          }]
        };
      } catch (err) {
        return { content: [{ type: "text", text: `Error creating task: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
      }
    }
  );

  // ─── update_task_progress ─────────────────────────────────────────────────

  server.tool(
    "update_task_progress",
    `Update a task's status, notes, or reschedule it. Use this to mark tasks as in_progress
    or done, adjust priorities, or recover a broken day without failing it
    (Recovery over perfection — a broken day is recalculated, not failed).`,
    {
      taskId: z.string().describe("The Appwrite document ID of the task to update."),
      status: z
        .enum(["todo", "in_progress", "done"])
        .optional()
        .describe("New status for the task."),
      priority: z.enum(["high", "medium", "low"]).optional().describe("Updated priority."),
      notes: z.string().optional().describe("Updated notes or context to add."),
      scheduledFor: z.string().optional().describe("Reschedule the task to a new ISO 8601 date."),
      leverageScore: z.number().int().min(0).max(100).optional().describe("Updated leverage score."),
    },
    async (args) => {
      try {
        const { taskId, ...updates } = args;
        const payload: Record<string, unknown> = {};
        if (updates.status !== undefined) {
          payload.status = updates.status;
          if (updates.status === "done") payload.completedAt = new Date().toISOString();
        }
        if (updates.priority !== undefined) payload.priority = updates.priority;
        if (updates.notes !== undefined) payload.notes = updates.notes;
        if (updates.scheduledFor !== undefined) payload.scheduledFor = updates.scheduledFor;
        if (updates.leverageScore !== undefined) payload.leverageScore = updates.leverageScore;

        const { updateDocument } = await import("../services/appwrite.js");
        const doc = await updateDocument(COLLECTIONS.TASKS, taskId, payload);
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: true,
              taskId: doc.$id,
              updatedFields: Object.keys(payload),
              message: `✅ Task updated successfully.`
            }, null, 2)
          }]
        };
      } catch (err) {
        return { content: [{ type: "text", text: `Error updating task: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
      }
    }
  );

  // ─── list_tasks ───────────────────────────────────────────────────────────

  server.tool(
    "list_tasks",
    "List tasks from AtlasOS filtered by status. Use this to get a full picture of what is todo, in_progress, or done.",
    {
      status: z
        .enum(["todo", "in_progress", "done", "all"])
        .default("todo")
        .describe("Filter tasks by status. 'all' returns every task."),
      limit: z.number().int().min(1).max(100).default(25).describe("Number of tasks to return. Max 100."),
    },
    async (args) => {
      try {
        const queries = [Query.limit(args.limit), Query.orderDesc("$createdAt")];
        if (args.status !== "all") queries.unshift(Query.equal("status", args.status));

        const res = await listDocuments(COLLECTIONS.TASKS, queries);
        const tasks = res.documents.map(t => ({
          id: t.$id,
          title: t.title,
          status: t.status,
          priority: t.priority,
          leverageScore: t.leverageScore,
          estimateMin: t.estimateMin,
          scheduledFor: t.scheduledFor,
          dueDate: t.dueDate,
          notes: t.notes ? t.notes.substring(0, 200) : null,
        }));

        return {
          content: [{
            type: "text",
            text: JSON.stringify({ success: true, count: tasks.length, tasks }, null, 2)
          }]
        };
      } catch (err) {
        return { content: [{ type: "text", text: `Error listing tasks: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
      }
    }
  );
}
