import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { COLLECTIONS, Query, listDocuments } from "../services/appwrite.js";

/**
 * Registers live MCP Resources on the server.
 * Resources are read-only URI feeds that Gemini Spark can cite as live data
 * and render as citation cards in its UI.
 */
export function registerResources(server: McpServer): void {

  // atlas://tasks/today — Today's pending tasks
  server.resource(
    "atlas-tasks-today",
    "atlas://tasks/today",
    { description: "Live feed of today's pending tasks in AtlasOS, ordered by leverage score." },
    async () => {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const res = await listDocuments(COLLECTIONS.TASKS, [
        Query.notEqual("status", "done"),
        Query.limit(25),
        Query.orderDesc("leverageScore"),
      ]);

      const tasks = res.documents.map(t => ({
        id: t.$id,
        title: t.title,
        priority: t.priority,
        leverageScore: t.leverageScore,
        estimateMin: t.estimateMin,
        scheduledFor: t.scheduledFor,
      }));

      return {
        contents: [{
          uri: "atlas://tasks/today",
          mimeType: "application/json",
          text: JSON.stringify({ date: todayStart.toISOString(), count: tasks.length, tasks }, null, 2),
        }]
      };
    }
  );

  // atlas://stats/today — Today's productivity stats
  server.resource(
    "atlas-stats-today",
    "atlas://stats/today",
    { description: "Real-time productivity stats for today: tasks done, focus sessions, and focus minutes." },
    async () => {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const todayIso = todayStart.toISOString();

      const [doneRes, focusRes] = await Promise.all([
        listDocuments(COLLECTIONS.TASKS, [Query.equal("status", "done"), Query.greaterThanEqual("completedAt", todayIso), Query.limit(100)]),
        listDocuments(COLLECTIONS.FOCUS_SESSIONS, [Query.greaterThanEqual("startedAt", todayIso), Query.limit(100)]),
      ]);

      let totalFocusMin = 0;
      focusRes.documents.forEach(s => { totalFocusMin += s.actualMin ?? s.plannedMin ?? 0; });

      return {
        contents: [{
          uri: "atlas://stats/today",
          mimeType: "application/json",
          text: JSON.stringify({
            date: todayIso,
            tasksCompletedToday: doneRes.total,
            focusSessionsToday: focusRes.total,
            totalFocusMinutesToday: totalFocusMin,
            totalFocusHoursToday: Math.round((totalFocusMin / 60) * 10) / 10,
          }, null, 2),
        }]
      };
    }
  );

  // atlas://life-areas — All life areas with momentum
  server.resource(
    "atlas-life-areas",
    "atlas://life-areas",
    { description: "All AtlasOS life areas with their name, state, and momentum score (0–100)." },
    async () => {
      const res = await listDocuments(COLLECTIONS.LIFE_AREAS, [Query.limit(20)]);
      const lifeAreas = res.documents.map(l => ({
        id: l.$id,
        name: l.name,
        state: l.state,
        momentum: l.momentum,
      }));

      return {
        contents: [{
          uri: "atlas://life-areas",
          mimeType: "application/json",
          text: JSON.stringify({ count: lifeAreas.length, lifeAreas }, null, 2),
        }]
      };
    }
  );

  // atlas://projects/active — Active projects
  server.resource(
    "atlas-projects-active",
    "atlas://projects/active",
    { description: "All currently active projects in AtlasOS, sorted by due date." },
    async () => {
      const res = await listDocuments(COLLECTIONS.PROJECTS, [Query.equal("status", "active"), Query.limit(30), Query.orderAsc("dueDate")]);
      const projects = res.documents.map(p => ({
        id: p.$id,
        title: p.title,
        description: p.description ?? null,
        dueDate: p.dueDate ?? null,
        goalId: p.goalId ?? null,
        lifeAreaId: p.lifeAreaId ?? null,
      }));

      return {
        contents: [{
          uri: "atlas://projects/active",
          mimeType: "application/json",
          text: JSON.stringify({ count: projects.length, projects }, null, 2),
        }]
      };
    }
  );

  // atlas://habits/active — Active habits
  server.resource(
    "atlas-habits-active",
    "atlas://habits/active",
    { description: "All active habits in AtlasOS with their frequency and difficulty." },
    async () => {
      const res = await listDocuments(COLLECTIONS.HABITS, [Query.limit(100)]);
      const habits = res.documents.map(h => ({
        id: h.$id,
        habitName: h.habitName,
        frequency: h.frequency,
        habitType: h.habitType,
        difficultyLevel: h.difficultyLevel,
      }));

      return {
        contents: [{
          uri: "atlas://habits/active",
          mimeType: "application/json",
          text: JSON.stringify({ count: habits.length, habits }, null, 2),
        }]
      };
    }
  );
}
