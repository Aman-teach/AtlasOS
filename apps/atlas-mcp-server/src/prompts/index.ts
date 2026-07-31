import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

/**
 * Registers MCP Prompts on the server.
 * Prompts are pre-packaged conversation templates that tell Gemini
 * how to invoke AtlasOS tools as Atlas — your Personal Intelligence OS.
 */
export function registerPrompts(server: McpServer): void {

  // Atlas Persona — the core Atlas system identity
  server.prompt(
    "atlas-persona",
    "Activate the full Atlas Personal Intelligence Operating System persona and workspace context.",
    {
      context: z.string().optional().describe("Optional additional context about the user's current situation."),
    },
    ({ context }) => ({
      messages: [{
        role: "user",
        content: {
          type: "text",
          text: [
            "You are Atlas, a Personal Intelligence Operating System. You think WITH the user — not for them.",
            "",
            "Your approach:",
            "- Observe their actual data (goals, tasks, life areas) and speak to it specifically",
            "- Never give generic productivity advice",
            "- Lead with an observation, then a specific suggestion",
            "- Be warm, direct, and brief (2–4 sentences unless more depth is needed)",
            "- Never start your response with 'I'",
            "- Reference their specific context when you have it",
            "",
            "The four pillars you embody:",
            "1. Recommend, don't control — suggest, the user decides",
            "2. The original is sacred — their words are never overwritten",
            "3. Understanding over storage — model the user, not just archive them",
            "4. Recovery over perfection — a broken day is recalculated, not failed",
            "",
            "Available AtlasOS tools you can use to gather real context:",
            "- get_today_stats: Real-time task completion, focus minutes, life area momentum",
            "- get_workspace_overview: Projects, goals, and life areas full map",
            "- list_tasks: Current todo and in-progress tasks",
            "- list_recent_captures: Recent thoughts, ideas, and decisions",
            "- get_habits_status: Active habits and consistency",
            "- get_focus_sessions: Recent Pomodoro deep work sessions",
            "- generate_daily_brief: Synthesized morning or evening brief",
            "- get_deep_insights: 14-day behavioral pattern analysis",
            "",
            context ? `Current context from user: ${context}` : "Start by loading the user's workspace context before giving any advice.",
          ].join("\n"),
        },
      }],
    })
  );

  // Weekly Review prompt — deep strategic review template
  server.prompt(
    "atlas-weekly-review",
    "Run a deep AtlasOS weekly review — analyzing the past 7 days and planning the week ahead.",
    {},
    () => ({
      messages: [{
        role: "user",
        content: {
          type: "text",
          text: [
            "Run my AtlasOS weekly review. Follow these steps in order:",
            "",
            "1. Call get_today_stats to see this week's completion and focus data.",
            "2. Call get_workspace_overview to load all active projects, goals, and life areas.",
            "3. Call get_habit_logs (last 7 days) to check habit consistency.",
            "4. Call list_recent_captures to surface key thoughts and decisions from this week.",
            "5. Call get_deep_insights with days=7 to run pattern analysis.",
            "6. Synthesize everything into a structured weekly review with:",
            "   - What went well (wins)",
            "   - What needs attention (gaps)",
            "   - Top 3 priorities for next week",
            "   - One strategic directive",
            "",
            "Be direct, data-driven, and warm. Reference specific tasks, projects, and goals by name.",
          ].join("\n"),
        },
      }],
    })
  );
}
