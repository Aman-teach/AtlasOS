import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { COLLECTIONS, Query, listDocuments } from "../services/appwrite.js";

export function registerStatsTools(server: McpServer) {

  // ─── get_today_stats ──────────────────────────────────────────────────────

  server.tool(
    "get_today_stats",
    `Get the user's real-time productivity statistics for today from AtlasOS.
    Returns tasks completed today, total Pomodoro focus sessions, total focus minutes,
    and life area momentum scores. Use this before giving any daily advice so you speak
    with real data, not generic encouragement.`,
    {},
    async () => {
      try {
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const todayIso = todayStart.toISOString();

        // Tasks completed today
        const tasksRes = await listDocuments(COLLECTIONS.TASKS, [
          Query.equal("status", "done"),
          Query.greaterThanEqual("completedAt", todayIso),
          Query.limit(100),
        ]);

        // Tasks that are todo or in_progress (pending)
        const pendingRes = await listDocuments(COLLECTIONS.TASKS, [
          Query.notEqual("status", "done"),
          Query.limit(100),
        ]);

        // Focus sessions today
        const focusRes = await listDocuments(COLLECTIONS.FOCUS_SESSIONS, [
          Query.greaterThanEqual("startedAt", todayIso),
          Query.limit(100),
        ]);

        let totalFocusMinutes = 0;
        for (const session of focusRes.documents) {
          totalFocusMinutes += session.actualMin ?? session.plannedMin ?? 0;
        }

        // Life areas momentum
        const lifeAreasRes = await listDocuments(COLLECTIONS.LIFE_AREAS, [Query.limit(20)]);
        const lifeAreas = lifeAreasRes.documents.map(l => ({
          name: l.name,
          state: l.state,
          momentum: l.momentum,
        }));

        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: true,
              today: todayIso,
              stats: {
                tasksCompletedToday: tasksRes.total,
                pendingTasks: pendingRes.total,
                focusSessionsToday: focusRes.total,
                totalFocusMinutesToday: totalFocusMinutes,
                totalFocusHoursToday: Math.round((totalFocusMinutes / 60) * 10) / 10,
              },
              completedTasks: tasksRes.documents.map(t => ({ id: t.$id, title: t.title, completedAt: t.completedAt })),
              highPriorityPending: pendingRes.documents
                .filter(t => t.priority === "high")
                .slice(0, 5)
                .map(t => ({ id: t.$id, title: t.title, priority: t.priority, leverageScore: t.leverageScore })),
              lifeAreas,
            }, null, 2)
          }]
        };
      } catch (err) {
        return { content: [{ type: "text", text: `Error fetching today's stats: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
      }
    }
  );
}
