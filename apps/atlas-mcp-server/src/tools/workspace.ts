import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { COLLECTIONS, Query, listDocuments } from "../services/appwrite.js";

export function registerWorkspaceTools(server: McpServer) {

  // ─── get_workspace_overview ───────────────────────────────────────────────

  server.tool(
    "get_workspace_overview",
    `Get a comprehensive overview of the user's active workspace in AtlasOS — their active
    projects, long-term goals (with 'why' reasoning and target dates), and life area health.
    Use this as the primary context-building tool before any strategic advice, planning session,
    or weekly review. Think of this as loading the user's "full life map" into context.`,
    {},
    async () => {
      try {
        const [projectsRes, goalsRes, lifeAreasRes] = await Promise.all([
          listDocuments(COLLECTIONS.PROJECTS, [Query.equal("status", "active"), Query.limit(30)]),
          listDocuments(COLLECTIONS.GOALS, [Query.equal("status", "active"), Query.limit(30)]),
          listDocuments(COLLECTIONS.LIFE_AREAS, [Query.limit(20)]),
        ]);

        const projects = projectsRes.documents.map(p => ({
          id: p.$id,
          title: p.title,
          description: p.description ?? null,
          dueDate: p.dueDate ?? null,
          goalId: p.goalId ?? null,
          lifeAreaId: p.lifeAreaId ?? null,
        }));

        const goals = goalsRes.documents.map(g => ({
          id: g.$id,
          title: g.title,
          why: g.why ?? null,
          targetDate: g.targetDate ?? null,
          progress: g.progress ?? 0,
          type: g.type ?? null,
          lifeAreaId: g.lifeAreaId ?? null,
          status: g.status,
        }));

        const lifeAreas = lifeAreasRes.documents.map(l => ({
          id: l.$id,
          name: l.name,
          state: l.state,
          momentum: l.momentum,
        }));

        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: true,
              summary: {
                activeProjects: projects.length,
                activeGoals: goals.length,
                lifeAreas: lifeAreas.length,
              },
              projects,
              goals,
              lifeAreas,
            }, null, 2)
          }]
        };
      } catch (err) {
        return { content: [{ type: "text", text: `Error fetching workspace overview: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
      }
    }
  );

  // ─── get_goals ────────────────────────────────────────────────────────────

  server.tool(
    "get_goals",
    `Retrieve the user's long-term goals from AtlasOS. Each goal has a title, the user's
    'why' (their deeper motivation), a target date, and a progress percentage.
    Use this to align any task creation, project planning, or daily advice with the
    user's bigger life objectives.`,
    {
      status: z
        .enum(["active", "completed", "all"])
        .default("active")
        .describe("Filter goals by status."),
    },
    async (args) => {
      try {
        const queries = [Query.limit(50)];
        if (args.status !== "all") queries.push(Query.equal("status", args.status));

        const res = await listDocuments(COLLECTIONS.GOALS, queries);
        const goals = res.documents.map(g => ({
          id: g.$id,
          title: g.title,
          why: g.why ?? null,
          targetDate: g.targetDate ?? null,
          progress: g.progress ?? 0,
          type: g.type ?? null,
          lifeAreaId: g.lifeAreaId ?? null,
          status: g.status,
          milestones: g.milestonesJson ? JSON.parse(g.milestonesJson) : [],
        }));

        return {
          content: [{
            type: "text",
            text: JSON.stringify({ success: true, count: goals.length, goals }, null, 2)
          }]
        };
      } catch (err) {
        return { content: [{ type: "text", text: `Error fetching goals: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
      }
    }
  );
}
