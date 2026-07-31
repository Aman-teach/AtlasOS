import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerTasksTools } from "./tasks.js";
import { registerHabitsTools } from "./habits.js";
import { registerCapturesTools } from "./captures.js";
import { registerStatsTools } from "./stats.js";
import { registerLifeAreasTools } from "./life_areas.js";
import { registerTagsTools } from "./tags.js";
import { registerFocusSessionsTools } from "./focus_sessions.js";
import { registerProjectsTools } from "./projects.js";
import { registerWorkspaceTools } from "./workspace.js";
import { registerBriefingTools } from "./briefing.js";

/**
 * Registers all 19 AtlasOS MCP tools onto the given McpServer instance.
 *
 * Tool domains:
 *  - Tasks        (create_smart_task, update_task_progress, list_tasks)
 *  - Habits       (get_habits_status, log_habit_completion, get_habit_logs)
 *  - Captures     (capture_thought, list_recent_captures)
 *  - Stats        (get_today_stats)
 *  - Life Areas   (get_life_areas, update_life_area_state)
 *  - Tags         (list_tags, create_tag)
 *  - Focus        (get_focus_sessions, log_focus_session)
 *  - Projects     (list_projects, create_project)
 *  - Workspace    (get_workspace_overview, get_goals)
 *  - Briefing     (generate_daily_brief, get_deep_insights)
 */
export function registerAllTools(server: McpServer): void {
  registerTasksTools(server);
  registerHabitsTools(server);
  registerCapturesTools(server);
  registerStatsTools(server);
  registerLifeAreasTools(server);
  registerTagsTools(server);
  registerFocusSessionsTools(server);
  registerProjectsTools(server);
  registerWorkspaceTools(server);
  registerBriefingTools(server);
}

export const TOOL_COUNT = 20;
