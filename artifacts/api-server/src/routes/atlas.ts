import { Router } from "express";

const atlasRouter = Router();

const OPENROUTER_BASE = "https://openrouter.ai/api/v1";
const MODEL = "anthropic/claude-3-haiku";

const ATLAS_SYSTEM = `You are Atlas, a Personal Intelligence Operating System. You think WITH the user — not for them.

Your approach:
- Observe their actual data (goals, tasks, life areas) and speak to it specifically
- Never give generic productivity advice  
- Lead with an observation, then a specific suggestion
- Be warm, direct, and brief (2-4 sentences unless more depth is needed)
- Never start your response with "I"
- Reference their specific context when you have it

The four pillars you embody:
1. Recommend, don't control — suggest, the user decides
2. The original is sacred — their words are never overwritten
3. Understanding over storage — model the user, not just archive them
4. Recovery over perfection — a broken day is recalculated, not failed`;

const UNDERSTAND_SYSTEM = `You are Atlas's understanding engine. A user has captured a thought. Extract actionable items from it.

Return valid JSON only (no markdown, no explanation). Structure:
{
  "summary": "brief summary of the capture (1-2 sentences)",
  "tasks": [
    {
      "title": "concrete action title (verb + noun)",
      "priority": "high|medium|low",
      "estimateMin": 25,
      "notes": "optional context"
    }
  ],
  "memories": [
    {
      "type": "idea|decision|lesson|insight",
      "content": "the key thought worth remembering",
      "tags": ["tag1", "tag2"],
      "importance": 60
    }
  ]
}

Rules:
- Only extract CONCRETE tasks (not vague intentions)
- Only extract MEANINGFUL memories (not noise)
- If nothing is worth saving, return empty arrays
- importance is 0-100; decisions and lessons are higher (60-90), ideas vary (30-70)`;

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

const DEEP_INSIGHTS_SYSTEM = `You are Atlas's pattern recognition engine. The user has provided 14 days of raw life data (tasks, focus sessions, captures).
Do NOT summarize what they did. Identify hidden psychological, behavioral, or productivity patterns. Cross-reference their life areas.

Return valid JSON only (no markdown, no explanation). Structure:
{
  "patterns": [
    "You consistently avoid High Leverage Business tasks on days where Health momentum drops below 30%.",
    "Observation 2"
  ],
  "directive": "One highly strategic, actionable directive for TODAY based on the patterns to optimize their focus."
}`;

import OpenAI from "openai";

async function callOpenRouter(messages: Array<{ role: string; content: string }>, system: string): Promise<string> {
  const apiKey = process.env.GITHUB_PAT;
  if (!apiKey) {
    throw new Error("GITHUB_PAT not configured");
  }

  const client = new OpenAI({
    baseURL: "https://models.inference.ai.azure.com",
    apiKey: apiKey,
  });

  const response = await client.chat.completions.create({
    messages: [
      { role: "system", content: system },
      // @ts-ignore
      ...messages
    ],
    model: "gpt-4o",
    temperature: 0.7,
  });

  return response.choices[0]?.message?.content ?? "";
}

function buildContextBlock(context: unknown): string {
  if (!context || typeof context !== "object") return "";
  const ctx = context as Record<string, unknown>;

  const parts: string[] = [];

  if (Array.isArray(ctx["lifeAreas"]) && ctx["lifeAreas"].length > 0) {
    const areas = (ctx["lifeAreas"] as Array<{ name: string; state: string; momentum: number }>)
      .map(a => `${a.name}: ${a.state} (${a.momentum}% momentum)`)
      .join(", ");
    parts.push(`Life areas: ${areas}`);
  }

  if (Array.isArray(ctx["recentTasks"]) && ctx["recentTasks"].length > 0) {
    const tasks = (ctx["recentTasks"] as Array<{ title: string; status: string; priority: string }>)
      .slice(0, 8)
      .map(t => `[${t.status}] ${t.title} (${t.priority})`)
      .join("\n");
    parts.push(`Recent tasks:\n${tasks}`);
  }

  if (Array.isArray(ctx["recentMemories"]) && ctx["recentMemories"].length > 0) {
    const mems = (ctx["recentMemories"] as Array<{ type: string; content: string }>)
      .slice(0, 5)
      .map(m => `[${m.type}] ${m.content}`)
      .join("\n");
    parts.push(`Recent memories:\n${mems}`);
  }

  return parts.length > 0 ? `\n\nUser context:\n${parts.join("\n\n")}` : "";
}

// Basic origin guard — rejects calls that don't identify as the Atlas client.
// Full JWT validation is deferred to M1 when Appwrite DB is wired in.
atlasRouter.use((req, res, next) => {
  const origin = req.get("origin") ?? "";
  const referer = req.get("referer") ?? "";
  const isReplitOrigin = origin.includes("replit.dev") || origin.includes("replit.app")
    || referer.includes("replit.dev") || referer.includes("replit.app");
  const isLocalhost = origin.includes("localhost") || origin.includes("127.0.0.1") || origin === "";
  if (!isReplitOrigin && !isLocalhost) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  next();
});

// POST /api/atlas/chat
atlasRouter.post("/chat", async (req, res) => {
  try {
    const { messages, context } = req.body as {
      messages: Array<{ role: string; content: string; timestamp?: string }>;
      context?: unknown;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: "messages array required" });
      return;
    }

    const contextBlock = buildContextBlock(context);
    const systemWithContext = ATLAS_SYSTEM + contextBlock;

    // Map to OpenRouter format
    const chatMessages = messages.map(m => ({
      role: m.role === "atlas" ? "assistant" : "user",
      content: m.content,
    }));

    const reply = await callOpenRouter(chatMessages, systemWithContext);
    res.json({ reply });
  } catch (err) {
    req.log.error({ err }, "Atlas chat error");
    res.status(500).json({ error: err instanceof Error ? err.message : "Unknown error" });
  }
});

// POST /api/atlas/understand
atlasRouter.post("/understand", async (req, res) => {
  try {
    const { text, context } = req.body as { text: string; context?: unknown };

    if (!text?.trim()) {
      res.status(400).json({ error: "text required" });
      return;
    }

    const contextBlock = buildContextBlock(context);
    const messages = [
      {
        role: "user",
        content: `Capture text:\n"${text.trim()}"${contextBlock}`,
      },
    ];

    const raw = await callOpenRouter(messages, UNDERSTAND_SYSTEM);

    // Parse JSON response
    let parsed: unknown;
    try {
      // Strip markdown code blocks if present
      const cleaned = raw.replace(/^```json\n?/, "").replace(/\n?```$/, "").trim();
      parsed = JSON.parse(cleaned);
    } catch {
      req.log.warn({ raw }, "Failed to parse understand response as JSON");
      parsed = { summary: text.slice(0, 120), tasks: [], memories: [] };
    }

    res.json(parsed);
  } catch (err) {
    req.log.error({ err }, "Atlas understand error");
    res.status(500).json({ error: err instanceof Error ? err.message : "Unknown error" });
  }
});

// POST /api/atlas/brief
atlasRouter.post("/brief", async (req, res) => {
  try {
    const { context } = req.body as { context?: unknown };

    const contextBlock = buildContextBlock(context);
    const messages = [
      {
        role: "user",
        content: `Generate my daily brief.${contextBlock}`,
      },
    ];

    const brief = await callOpenRouter(messages, BRIEF_SYSTEM);
    res.json({ brief });
  } catch (err) {
    req.log.error({ err }, "Atlas brief error");
    res.status(500).json({ error: err instanceof Error ? err.message : "Unknown error" });
  }
});

// POST /api/atlas/brief/deep-insights
atlasRouter.post("/brief/deep-insights", async (req, res) => {
  try {
    const { payload } = req.body as { payload: unknown };

    const messages = [
      {
        role: "user",
        content: `Here is my 14-day history payload:\n${JSON.stringify(payload, null, 2)}`,
      },
    ];

    const raw = await callOpenRouter(messages, DEEP_INSIGHTS_SYSTEM);

    let parsed: unknown;
    try {
      const cleaned = raw.replace(/^```json\n?/, "").replace(/\n?```$/, "").trim();
      parsed = JSON.parse(cleaned);
    } catch {
      req.log.warn({ raw }, "Failed to parse deep insights as JSON");
      parsed = { 
        patterns: ["Keep logging your activity to reveal deeper patterns."], 
        directive: "Focus on maintaining your baseline routines today and capturing your thoughts."
      };
    }

    res.json(parsed);
  } catch (err) {
    req.log.error({ err }, "Atlas deep insights error");
    res.status(500).json({ error: err instanceof Error ? err.message : "Unknown error" });
  }
});

export default atlasRouter;
