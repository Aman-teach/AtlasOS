import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { listDocs } from '../api.js';

export async function runDailyReview(env) {
  const model = env('OLLAMA_MODEL', 'qwen2.5:7b');
  const ollamaUrl = env('OLLAMA_URL', 'http://localhost:11434');
  const vaultPath = env('OBSIDIAN_VAULT_PATH');

  if (!vaultPath || !fs.existsSync(vaultPath)) {
    console.error("Vault path is not configured or doesn't exist.");
    return;
  }

  console.log("Fetching open tasks and recent episodes from Appwrite...");
  
  // 1. Fetch open tasks
  let tasks = [];
  try {
    const allTasks = await listDocs('tasks');
    tasks = allTasks.filter(t => t.status === 'todo');
  } catch (e) {
    console.error("Failed to fetch open tasks:", e.message);
  }

  // 2. Fetch recent episodes, goals, and habits
  let episodes = [];
  let goals = [];
  let habits = [];
  try {
    episodes = await listDocs('episodes');
    // Sort descending by date
    episodes.sort((a, b) => new Date(b.occurred_at) - new Date(a.occurred_at));
    episodes = episodes.slice(0, 5); // take latest 5
    
    goals = await listDocs('goals');
    habits = await listDocs('habits');
  } catch (e) {
    console.error("Failed to fetch auxiliary data:", e.message);
  }

  // 2.5 Retrieve Context via QMD for Top Tasks
  console.log("Retrieving deep context from Obsidian for top tasks...");
  let qmdContext = "";
  const topTasks = tasks.filter(t => t.priority === 'high').slice(0, 2);
  for (const t of topTasks) {
    try {
      // Use search to avoid downloading heavy LLM models
      const stdout = execSync(`qmd search "${t.title}" -c "${vaultPath}" --format json -n 2`, { encoding: 'utf-8' });
      const results = JSON.parse(stdout);
      if (results && results.length > 0) {
        qmdContext += `\nFor task "${t.title}", I found these relevant notes from your vault:\n`;
        results.forEach(r => {
          qmdContext += `- From [${r.title}]: "${r.snippet.replace(/\n/g, ' ')}"\n`;
        });
      }
    } catch(err) {
      // QMD might fail if not fully indexed or path issues, ignore silently
    }
  }

  // 3. Build the prompt
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  
  let promptText = `Act as my Chief of Staff. Today is ${today}. Write a strategic, highly actionable morning brief for me.
Communication style: Direct, specific, non-cheesy, biased towards execution and forward momentum. Avoid AI artifacts.

Your goal is to provide a "proper overview of where I am going and what direction I'm moving forward."
Here are my current overarching goals:
`;
  if (goals.length > 0) {
    goals.forEach(g => { promptText += `- ${g.title}\n`; });
  } else {
    promptText += `- No active goals defined.\n`;
  }
  
  promptText += `\nHere are my habits to track:\n`;
  if (habits.length > 0) {
    habits.forEach(h => { promptText += `- ${h.title || h.name || h.habitName || 'Untitled'}\n`; });
  }

  promptText += `\nHere is what happened recently:\n`;
  if (episodes.length > 0) {
    episodes.forEach(ep => {
      promptText += `- ${ep.summary} (${new Date(ep.occurred_at).toLocaleDateString()})\n`;
    });
  } else {
    promptText += `- No recent episodes logged.\n`;
  }

  promptText += `\nHere are my open tasks for today:\n`;
  if (tasks.length > 0) {
    tasks.forEach(t => {
      promptText += `- ${t.title || 'Untitled'} (Priority: ${t.priority || 'None'}, Due: ${t.scheduledFor || 'None'})\n`;
    });
  } else {
    promptText += `- No open tasks! Enjoy the day.\n`;
  }

  if (qmdContext) {
    promptText += `\nHere is context retrieved directly from my Obsidian "Second Brain" to help me execute the top tasks:\n${qmdContext}\n`;
  }

  promptText += `
Format the brief in Markdown with these three sections:
1. **The Horizon**: A short strategic overview of my goals and direction based on the data.
2. **The Execution**: My prioritized tasks for today. Integrate the Obsidian context directly into advice for executing those specific tasks.
3. **The Friction**: Any missing habits or overdue tasks to watch out for.
If I have no open tasks, explicitly say so and do NOT invent or hallucinate any tasks. Do not include any meta-commentary.`;

  console.log("Generating your morning brief using Atlas...");

  // 4. Call Ollama
  let brief = "";
  try {
    const res = await fetch(`${ollamaUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: model,
        messages: [{ role: 'user', content: promptText }],
        stream: false,
        options: { temperature: 0.3 }
      })
    });
    if (!res.ok) throw new Error(await res.text());
    const data = await res.json();
    brief = data.message.content;
  } catch (e) {
    console.error("Failed to generate brief from Ollama:", e.message);
    return;
  }

  // 5. Save to Obsidian
  const dailyFolder = path.join(vaultPath, 'Daily notes');
  if (!fs.existsSync(dailyFolder)) {
    fs.mkdirSync(dailyFolder, { recursive: true });
  }

  const yyyy = new Date().getFullYear();
  const mm = String(new Date().getMonth() + 1).padStart(2, '0');
  const dd = String(new Date().getDate()).padStart(2, '0');
  
  // Format: Atlas Brief - 2026-07-21.md
  const fileName = `Atlas Brief - ${yyyy}-${mm}-${dd}.md`;
  const filePath = path.join(dailyFolder, fileName);

  const header = `---
date: ${yyyy}-${mm}-${dd}
type: daily-brief
---

# ${fileName.replace('.md', '')}

`;

  const finalContent = header + brief;

  fs.writeFileSync(filePath, finalContent, 'utf8');

  console.log(`\n✅ Morning brief generated successfully!`);
  console.log(`Saved to: Obsidian -> Daily notes -> ${fileName}`);
}
