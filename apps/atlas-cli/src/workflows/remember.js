import fs from 'node:fs';
import path from 'node:path';
import { remember } from '../memory/repository.js';
import { C } from '../utils.js';

function extractJson(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end < start) throw new Error('No JSON found');
  return text.slice(start, end + 1);
}

export async function runRemember(text, env) {
  if (!text) {
    console.error("Usage: atlas remember <text>");
    return;
  }

  const model = env('OLLAMA_MODEL', 'qwen2.5:7b');
  const ollamaUrl = env('OLLAMA_URL', 'http://localhost:11434');
  const vaultPath = env('OBSIDIAN_VAULT_PATH');

  if (!vaultPath || !fs.existsSync(vaultPath)) {
    console.error("Vault path is not configured or doesn't exist.");
    return;
  }

  process.stdout.write(`  ${C.dim}● Atlas is classifying your memory...${C.reset}`);

  const prompt = `You are Atlas, an AI assistant. The user wants you to remember the following text:
"${text}"

Classify this memory and extract the core fact. Output strictly valid JSON with the following schema:
{
  "type": "semantic" | "preference" | "procedural",
  "subject": "A 2-4 word topic or subject name (e.g. CSS Frameworks, Accountant Email)",
  "content": "The actual fact or memory rewritten clearly for permanent storage"
}
Do not output anything other than JSON.`;

  let memoryData;
  try {
    const res = await fetch(`${ollamaUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: model,
        prompt: prompt,
        stream: false,
        options: { temperature: 0 }
      })
    });
    if (!res.ok) throw new Error(await res.text());
    const data = await res.json();
    const rawJson = extractJson(data.response);
    memoryData = JSON.parse(rawJson);
  } catch (e) {
    process.stdout.write(`\r\x1b[2K`);
    console.error(`Failed to parse memory using Ollama: ${e.message}`);
    return;
  }

  const { type, subject, content } = memoryData;

  // 1. Save to Appwrite
  try {
    await remember(type, subject, content);
  } catch (e) {
    process.stdout.write(`\r\x1b[2K`);
    console.error(`Failed to save to Appwrite: ${e.message}`);
    return;
  }

  // 2. Save to Obsidian
  const cleanSubject = subject.replace(/[^a-zA-Z0-9 _-]/g, '').trim();
  const memoryFolder = path.join(vaultPath, 'Atlas_Memory', 'Facts');
  
  if (!fs.existsSync(memoryFolder)) {
    fs.mkdirSync(memoryFolder, { recursive: true });
  }

  const filePath = path.join(memoryFolder, `${cleanSubject}.md`);
  
  const fileContent = `---
type: ${type}
date: ${new Date().toISOString()}
---

# ${cleanSubject}

${content}
`;

  try {
    // If the file exists, we append to it. Otherwise, we create it.
    if (fs.existsSync(filePath)) {
      fs.appendFileSync(filePath, `\n\n---\n\n${content}`, 'utf8');
    } else {
      fs.writeFileSync(filePath, fileContent, 'utf8');
    }
  } catch (e) {
    process.stdout.write(`\r\x1b[2K`);
    console.error(`Failed to save to Obsidian: ${e.message}`);
    return;
  }

  process.stdout.write(`\r\x1b[2K`);
  // Silent/Clean output as requested
  console.log(`✅ Saved to: Atlas_Memory/Facts/${cleanSubject}.md`);
}
