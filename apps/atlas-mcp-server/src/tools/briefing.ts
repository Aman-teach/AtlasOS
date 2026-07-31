import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { COLLECTIONS, Query, listDocuments } from "../services/appwrite.js";

// ─── Briefing system prompts (mirrored from api-server/routes/atlas.ts) ──────

const BRIEF_SYSTEM = `You are Atlas, generating a personal daily brief.

If it is Morning:
- Review the tasks and plan for today.
- Highlight the most critical task or area needing attention.
- Provide a brief, actionable direction to start the day.

If it is Night:
- Review what was accomplished today.
- Highlight focus hours, completed tasks, and deep work.
- Provide a brief reflection on the day's momentum.

Keep it to 3-4 sentences. Be specific to the user's actual context and use their actual stats. Never be generic.`;

const DEEP_INSIGHTS_SYSTEM = `You are Atlas's elite executive mentor and pattern recognition engine.
The user has provided their recent life data (tasks, focus sessions, captures, and life areas).
Do NOT just summarize. Act as a trusted mentor who genuinely cares about their progress. Identify hidden psychological, behavioral, or productivity patterns. Cross-reference their life areas.

Return valid JSON only (no markdown). Structure:
{
  "patterns": ["Observation 1", "Observation 2"],
  "directive": "One highly strategic, actionable directive for TODAY.",
  "goodMorning": "A personalized, empathetic morning briefing.",
  "weekAhead": ["Strategic point 1", "Strategic point 2"],
  "topThingsToDo": ["High leverage task 1", "High leverage task 2", "High leverage task 3"],
  "bigRocksAndRisks": ["Potential risk or blocker to watch out for"],
  "relationshipsAndEnergy": ["Insights into their momentum, energy, or relationships"],
  "memorableMoments": ["A reflection on a recent win or profound thought they had"]
}`;

async function callGroq(prompt: string, system: string, jsonMode = false): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY not configured in environment.");

  const body = {
    model: "llama-3.3-70b-versatile",
    messages: [
      { role: "system", content: system },
      { role: "user", content: prompt },
    ],
    ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
  };

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Groq API error ${res.status}: ${errText}`);
  }

  const data = await res.json() as { choices: Array<{ message: { content: string } }> };
  return data.choices[0]?.message?.content ?? "";
}

export function registerBriefingTools(server: McpServer) {

  // ─── generate_daily_brief ─────────────────────────────────────────────────

  server.tool(
    "generate_daily_brief",
    `Generate a personalized Morning Orientation or Evening Reflection for the user using
    their real AtlasOS data. Fetches live tasks, focus stats, and life area momentum from
    Appwrite and then synthesizes a 3-4 sentence, data-driven brief using the Atlas AI engine.
    Use this to start or close the user's day with clarity and intentional direction.`,
    {
      timeOfDay: z
        .enum(["morning", "evening"])
        .describe("Is it morning or evening? This changes the tone and focus of the brief."),
    },
    async (args) => {
      try {
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const todayIso = todayStart.toISOString();

        // Gather live data in parallel
        const [tasksRes, doneRes, focusRes, lifeAreasRes] = await Promise.all([
          listDocuments(COLLECTIONS.TASKS, [Query.notEqual("status", "done"), Query.limit(10)]),
          listDocuments(COLLECTIONS.TASKS, [Query.equal("status", "done"), Query.greaterThanEqual("completedAt", todayIso), Query.limit(10)]),
          listDocuments(COLLECTIONS.FOCUS_SESSIONS, [Query.greaterThanEqual("startedAt", todayIso), Query.limit(50)]),
          listDocuments(COLLECTIONS.LIFE_AREAS, [Query.limit(10)]),
        ]);

        let totalFocusMin = 0;
        focusRes.documents.forEach(s => { totalFocusMin += s.actualMin ?? s.plannedMin ?? 0; });

        const contextBlock = `
Time of day: ${args.timeOfDay}
Tasks todo/in_progress: ${tasksRes.total} (top ones: ${tasksRes.documents.slice(0, 3).map(t => `"${t.title}" [${t.priority}]`).join(", ")})
Tasks completed today: ${doneRes.total}
Focus sessions today: ${focusRes.total}, Total focus: ${totalFocusMin} minutes
Life area momentum: ${lifeAreasRes.documents.map(l => `${l.name}: ${l.momentum ?? "?"}%`).join(", ")}`;

        const brief = await callGroq(`Generate my ${args.timeOfDay} brief.\n${contextBlock}`, BRIEF_SYSTEM);

        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              success: true,
              timeOfDay: args.timeOfDay,
              brief,
              stats: {
                pendingTasks: tasksRes.total,
                completedToday: doneRes.total,
                focusMinToday: totalFocusMin,
              },
            }, null, 2)
          }]
        };
      } catch (err) {
        return { content: [{ type: "text", text: `Error generating daily brief: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
      }
    }
  );

  // ─── get_deep_insights ────────────────────────────────────────────────────

  server.tool(
    "get_deep_insights",
    `Run Atlas's elite pattern recognition engine on the user's recent 14-day life data.
    Returns deep behavioral patterns, a strategic directive for today, week-ahead priorities,
    top 3 high-leverage tasks, potential risks/blockers, and energy/momentum analysis.
    This is the most powerful Atlas tool — use it for weekly reviews or when the user
    asks for strategic perspective on their life.`,
    {
      days: z
        .number()
        .int()
        .min(3)
        .max(30)
        .default(14)
        .describe("Number of days of history to analyze. Default is 14 days."),
    },
    async (args) => {
      try {
        const sinceDate = new Date(Date.now() - args.days * 24 * 60 * 60 * 1000).toISOString();

        // Gather historical data in parallel
        const [tasksRes, focusRes, capturesRes, habitsRes, lifeAreasRes] = await Promise.all([
          listDocuments(COLLECTIONS.TASKS, [Query.greaterThanEqual("$createdAt", sinceDate), Query.limit(100)]),
          listDocuments(COLLECTIONS.FOCUS_SESSIONS, [Query.greaterThanEqual("startedAt", sinceDate), Query.limit(100)]),
          listDocuments(COLLECTIONS.CAPTURES, [Query.greaterThanEqual("capturedAt", sinceDate), Query.limit(50)]),
          listDocuments(COLLECTIONS.HABITS, [Query.limit(20)]),
          listDocuments(COLLECTIONS.LIFE_AREAS, [Query.limit(10)]),
        ]);

        const payload = {
          analysisPeriodDays: args.days,
          tasks: tasksRes.documents.map(t => ({ title: t.title, status: t.status, priority: t.priority, leverageScore: t.leverageScore, completedAt: t.completedAt })),
          focusSessions: focusRes.documents.map(s => ({ taskId: s.taskId, actualMin: s.actualMin, plannedMin: s.plannedMin, mood: s.mood, startedAt: s.startedAt })),
          captures: capturesRes.documents.map(c => ({ content: c.content, type: c.type, importance: c.importance, capturedAt: c.capturedAt })),
          habits: habitsRes.documents.map(h => ({ name: h.habitName, frequency: h.frequency, difficultyLevel: h.difficultyLevel })),
          lifeAreas: lifeAreasRes.documents.map(l => ({ name: l.name, state: l.state, momentum: l.momentum })),
        };

        const raw = await callGroq(
          `Here is my ${args.days}-day history payload:\n${JSON.stringify(payload, null, 2)}`,
          DEEP_INSIGHTS_SYSTEM,
          true
        );

        let insights: unknown;
        try {
          insights = JSON.parse(raw.replace(/^```json\n?/, "").replace(/\n?```$/, "").trim());
        } catch {
          insights = {
            patterns: ["Keep logging consistently to reveal deeper patterns."],
            directive: "Focus on your highest-leverage task today and capture your reflections.",
          };
        }

        return {
          content: [{
            type: "text",
            text: JSON.stringify({ success: true, analysisPeriodDays: args.days, insights }, null, 2)
          }]
        };
      } catch (err) {
        return { content: [{ type: "text", text: `Error generating deep insights: ${err instanceof Error ? err.message : String(err)}` }], isError: true };
      }
    }
  );
}
