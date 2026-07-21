import { runAgent } from './src/agent.js';
import { obsidianTools } from './src/obsidian.js';

async function test() {
  const userPrompt = '/folder create a new folder name " rahel speaks "';
  
  const copilotSystem = `You are the Atlas Obsidian Copilot. 
Your ONLY purpose is to translate the user's natural language request into a single raw JSON object that represents an Obsidian CLI command.
DO NOT output any conversational text. ONLY output the JSON object.

The command string must use the official Obsidian CLI syntax.
Common commands:
- create path="Folder Name" (creates a folder automatically by creating a note inside it, or just creates the note)
- create path="Folder/Note.md" content="text"
- daily:append content="Hello"
- search query="ideas"

Example output for creating a folder:
{"command": "create path=\\"Folder Name/placeholder.md\\""}`;
    
  let sanitizedPrompt = userPrompt;
  const quoteCount = (sanitizedPrompt.match(/"/g) || []).length;
  if (quoteCount % 2 !== 0) {
    sanitizedPrompt += '"'; 
  }
  
  try {
    console.log('Starting...');
    const response = await runAgent(sanitizedPrompt, 'http://127.0.0.1:11434', 'qwen2.5:7b', [], copilotSystem, true);
    console.log("RAW LLM RESPONSE:", response);
    
    const startIndex = response.indexOf('{');
    const endIndex = response.lastIndexOf('}');
    if (startIndex !== -1 && endIndex !== -1 && endIndex > startIndex) {
      const jsonStr = response.substring(startIndex, endIndex + 1);
      const parsed = JSON.parse(jsonStr);
      if (parsed.command) {
        console.log(`[Debug] Command parsed:`, parsed.command);
        const executeFn = obsidianTools.find(t => t.name === 'execute_obsidian_cli').execute;
        const result = await executeFn(parsed);
        console.log(`\n  ✔ ${result.trim().replace(/\\n/g, '\n  ')}\n`);
      } else {
        console.log(`\n  [Debug] Parsed JSON missing command:`, parsed);
      }
    } else {
       console.log(`\n  [Debug] Response did not contain JSON blocks: ${response}`);
    }
  } catch(e) {
    console.log('Crash:', e);
  }
}

test();
