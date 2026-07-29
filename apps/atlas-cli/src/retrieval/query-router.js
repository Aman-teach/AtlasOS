import { getConfig } from '../api.js';

/**
 * Uses the local Ollama model to generate a structured search plan
 * based on the user's intent. This prevents executing broad, heavy searches 
 * across the entire vault when a targeted search is more appropriate.
 */
export async function buildQueryPlan(userQuery, context = {}) {
  const cfg = getConfig();
  
  const systemPrompt = `You are the query router for AtlasOS. 
Given the user's query, output a JSON object representing the search plan.
Do NOT output any markdown blocks or conversational text. Output ONLY raw JSON.

Schema:
{
  "intent": "recall|find_exact|plan|execute|reflect",
  "topics": ["list", "of", "topics"],
  "exactTerms": ["exact quotes or names"],
  "timeRange": { "start": "YYYY-MM-DD", "end": "YYYY-MM-DD" }, // null if not applicable
  "collections": ["folders to search"],
  "memoryTypes": ["semantic", "episodic", "action", "procedural"],
  "retrievalMode": "lexical|semantic|hybrid",
  "needsSourceBlocks": true
}`;

  const userPrompt = `User Query: "${userQuery}"\nCurrent Date: ${new Date().toISOString().split('T')[0]}`;

  try {
    const res = await fetch(`${cfg.ollamaUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: cfg.ollamaModel,
        prompt: userPrompt,
        system: systemPrompt,
        stream: false,
        options: { temperature: 0 },
        format: 'json' // Force Ollama to output valid JSON
      }),
    });
    
    if (!res.ok) throw new Error(`Ollama failed: ${res.status} ${await res.text()}`);
    
    const data = await res.json();
    const plan = JSON.parse(data.response);
    return plan;
  } catch (error) {
    console.warn(`Query Routing failed, falling back to basic hybrid search: ${error.message}`);
    // Fallback plan
    return {
      intent: "recall",
      topics: [userQuery],
      exactTerms: [],
      timeRange: null,
      collections: [],
      memoryTypes: ["semantic", "episodic", "action"],
      retrievalMode: "hybrid",
      needsSourceBlocks: true
    };
  }
}
