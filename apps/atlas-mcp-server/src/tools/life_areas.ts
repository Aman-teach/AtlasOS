import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { COLLECTIONS, Query, listDocuments } from "../services/appwrite.js";

export function registerLifeAreasTools(server: McpServer) {

  // ─── get_life_areas ───────────────────────────────────────────────────────

  server.tool(
    "get_life_areas",
    `Fetch all life areas from AtlasOS — the high-level domains of the user's life such as
    Health, Career, Relationships, Finance, and Personal Growth. Each life area has a name,
    current state (e.g. 'active', 'neglected'), and a momentum score (0–100).
    Use this to understand which areas of life need attention and which are thriving.`,
    {},
    async () => {
      try {
        const res = await listDocuments(COLLECTIONS.LIFE_AREAS, [Query.limit(20)]);
        const lifeAreas = res.documents.map(l => ({
          id: l.$id,
          name: l.name,
          state: l.state,
          momentum: l.momentum,
          description: l.description ?? null,
          color: l.color ?? null,
          icon: l.icon ?? null,
        }));

        // Sort by momentum ascending so lowest-momentum areas appear first (need attention)
        lifeAreas.sort((a, b) => (a.momentum ?? 0) - (b.momentum ?? 0));

        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: true,
              count: lifeAreas.length,
              lifeAreas,
              insight: lifeAreas.length > 0
                ? `⚠️ Areas needing attention: ${lifeAreas.filter(l => (l.momentum ?? 50) < 40).map(l => l.name).join(", ") || "None — great balance!"}`
                : "No life areas configured yet.",
            }, null, 2)
          }]
        };
      } catch (err) {
        return { content: [{ type: "text", text: `Error fetching life areas: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
      }
    }
  );

  // ─── update_life_area_state ───────────────────────────────────────────────

  server.tool(
    "update_life_area_state",
    `Update the state or momentum of a specific life area. Use when the user indicates
    a domain of their life has changed (e.g. "my health momentum is really high lately"
    or "I've been neglecting my finances").`,
    {
      lifeAreaId: z.string().describe("The Appwrite document ID of the life area to update."),
      state: z
        .enum(["active", "neglected", "paused", "thriving", "struggling"])
        .optional()
        .describe("New state label for the life area."),
      momentum: z
        .number()
        .int()
        .min(0)
        .max(100)
        .optional()
        .describe("New momentum score 0–100. 80+ is thriving, below 40 needs attention."),
    },
    async (args) => {
      try {
        const { updateDocument } = await import("../services/appwrite.js");
        const payload: Record<string, unknown> = {};
        if (args.state !== undefined) payload.state = args.state;
        if (args.momentum !== undefined) payload.momentum = args.momentum;

        if (Object.keys(payload).length === 0) {
          return { content: [{ type: "text", text: "No updates provided. Please specify state or momentum." }], isError: true };
        }

        const doc = await updateDocument(COLLECTIONS.LIFE_AREAS, args.lifeAreaId, payload);
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: true,
              lifeAreaId: doc.$id,
              updatedFields: Object.keys(payload),
              message: `✅ Life area updated successfully.`
            }, null, 2)
          }]
        };
      } catch (err) {
        return { content: [{ type: "text", text: `Error updating life area: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
      }
    }
  );
}
