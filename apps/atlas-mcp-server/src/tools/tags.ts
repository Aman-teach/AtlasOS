import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { COLLECTIONS, Query, createDocument, listDocuments } from "../services/appwrite.js";

export function registerTagsTools(server: McpServer) {

  // ─── list_tags ────────────────────────────────────────────────────────────

  server.tool(
    "list_tags",
    `Fetch all tags from AtlasOS. Use this BEFORE creating tasks or captures to
    check existing tag names and their IDs. This prevents duplicates and ensures
    Gemini tags content using the user's real existing taxonomy.`,
    {},
    async () => {
      try {
        const res = await listDocuments(COLLECTIONS.TAGS, [Query.limit(100), Query.orderAsc("name")]);
        const tags = res.documents.map(t => ({
          id: t.$id,
          name: t.name,
          color: t.color ?? null,
        }));

        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: true,
              count: tags.length,
              tags,
              tip: "Use the 'id' value when passing tagIds to create_smart_task or capture_thought."
            }, null, 2)
          }]
        };
      } catch (err) {
        return { content: [{ type: "text", text: `Error fetching tags: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
      }
    }
  );

  // ─── create_tag ───────────────────────────────────────────────────────────

  server.tool(
    "create_tag",
    "Create a new tag in AtlasOS. Only create a new tag if list_tags confirms it doesn't already exist.",
    {
      name: z.string().describe("Name of the new tag, e.g. 'Deep Work', 'Urgent', 'Health'."),
      color: z
        .string()
        .optional()
        .default("#808080")
        .describe("Hex color code for the tag, e.g. '#FF5733'. Defaults to grey."),
    },
    async (args) => {
      try {
        const doc = await createDocument(COLLECTIONS.TAGS, {
          name: args.name,
          color: args.color ?? "#808080",
        });

        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: true,
              tagId: doc.$id,
              name: args.name,
              color: args.color,
              message: `✅ Tag "${args.name}" created. Use tagId: "${doc.$id}" when linking to tasks or captures.`
            }, null, 2)
          }]
        };
      } catch (err) {
        return { content: [{ type: "text", text: `Error creating tag: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
      }
    }
  );
}
