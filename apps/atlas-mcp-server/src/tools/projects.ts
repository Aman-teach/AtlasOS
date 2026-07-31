import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { COLLECTIONS, Query, createDocument, listDocuments } from "../services/appwrite.js";

export function registerProjectsTools(server: McpServer) {

  // ─── list_projects ────────────────────────────────────────────────────────

  server.tool(
    "list_projects",
    `Fetch the user's projects from AtlasOS — the medium-term containers of meaningful work
    linked to goals and life areas. Each project has a title, status, due date, linked goalId,
    and linked lifeAreaId. Use this to understand what the user is actively working on and
    how it fits into their bigger picture.`,
    {
      status: z
        .enum(["active", "completed", "paused", "all"])
        .default("active")
        .describe("Filter projects by status."),
    },
    async (args) => {
      try {
        const queries = [Query.limit(50), Query.orderAsc("dueDate")];
        if (args.status !== "all") queries.push(Query.equal("status", args.status));

        const res = await listDocuments(COLLECTIONS.PROJECTS, queries);
        const projects = res.documents.map(p => ({
          id: p.$id,
          title: p.title,
          description: p.description ?? null,
          status: p.status,
          dueDate: p.dueDate ?? null,
          goalId: p.goalId ?? null,
          lifeAreaId: p.lifeAreaId ?? null,
          completedAt: p.completedAt ?? null,
        }));

        return {
          content: [{
            type: "text",
            text: JSON.stringify({ success: true, count: projects.length, projects }, null, 2)
          }]
        };
      } catch (err) {
        return { content: [{ type: "text", text: `Error listing projects: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
      }
    }
  );

  // ─── create_project ───────────────────────────────────────────────────────

  server.tool(
    "create_project",
    `Create a new project in AtlasOS. Projects are medium-term work containers that link
    to a goal and a life area. Use this when the user wants to start tracking a new initiative,
    campaign, learning journey, or multi-step personal project.`,
    {
      title: z.string().describe("Project title, e.g. 'Launch AtlasOS Beta' or 'Learn Spanish B2'."),
      description: z.string().optional().describe("Detailed description of what this project is about."),
      dueDate: z.string().optional().describe("Target completion date in ISO 8601 format."),
      goalId: z.string().optional().describe("Appwrite document ID of the goal this project contributes to."),
      lifeAreaId: z.string().optional().describe("Appwrite document ID of the life area this project belongs to."),
      status: z
        .enum(["active", "paused"])
        .default("active")
        .describe("Initial status. Defaults to active."),
    },
    async (args) => {
      try {
        const payload = {
          title: args.title,
          description: args.description ?? null,
          dueDate: args.dueDate ?? null,
          goalId: args.goalId ?? null,
          lifeAreaId: args.lifeAreaId ?? null,
          status: args.status,
          completedAt: null,
        };

        const doc = await createDocument(COLLECTIONS.PROJECTS, payload);
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: true,
              projectId: doc.$id,
              title: args.title,
              status: args.status,
              message: `✅ Project "${args.title}" created and now active in your workspace!`
            }, null, 2)
          }]
        };
      } catch (err) {
        return { content: [{ type: "text", text: `Error creating project: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
      }
    }
  );
}
