import { execSync } from 'child_process';
import { select, input } from '@inquirer/prompts';
import { runAgent } from '../agent.js';
import { getConfig } from '../api.js';
import { obsidianTools } from '../obsidian.js';

function executeObsidian(cmdString) {
  try {
    execSync(`obsidian ${cmdString}`, {
      stdio: 'inherit'
    });
  } catch (err) {
    if (err.code === 'ENOENT') {
      console.error("Error: The official Obsidian CLI ('obsidian') was not found in your PATH.");
    } else if (err.status) {
      process.exitCode = err.status;
    } else {
      console.error(`Error: ${err.message}`);
    }
  }
}

export async function runObsidianCli(args) {
  // If arguments are provided, bypass interactive UI and run directly
  if (args.length > 0) {
    // Reconstruct the argument string safely
    const cmdStr = args.map(a => a.includes(' ') ? `"${a}"` : a).join(' ');
    return executeObsidian(cmdStr);
  }

  const { ollama, defaultModel } = getConfig();
  const model = defaultModel || 'qwen2.5:7b';
  
  console.log("\n  ● Atlas Obsidian Copilot");
  console.log("  Type a slash command to focus the AI, or just use plain English.");
  console.log("  (Type 'exit' to quit)\n");
  console.log("  Available commands:");
  console.log("  /note      - Create or edit notes");
  console.log("  /folder    - Manage folders");
  console.log("  /daily     - Append to your daily note");
  console.log("  /search    - Search your vault");
  console.log("  /task      - View or manage tasks");
  console.log("  /plugin    - Enable/disable plugins");
  console.log("  /property  - Read/write note properties");
  console.log("  /bookmark  - Manage bookmarks\n");
  
  while (true) {
    const userPrompt = await input({ message: '❯' });
    if (!userPrompt || userPrompt.toLowerCase() === 'exit') break;
    
    // We bypass Ollama's native tool calling array because it is highly unstable on 7B models.
    // Instead, we force raw JSON output and parse it manually.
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
    
    console.log();
    // Pass empty array for tools so it doesn't try to use native tool calling, and pass noMemory=true
    const response = await runAgent(sanitizedPrompt, ollama, model, [], copilotSystem, true);
    
    try {
      const startIndex = response.indexOf('{');
      const endIndex = response.lastIndexOf('}');
      if (startIndex !== -1 && endIndex !== -1 && endIndex > startIndex) {
        const jsonStr = response.substring(startIndex, endIndex + 1);
        const parsed = JSON.parse(jsonStr);
        if (parsed.command) {
          process.stdout.write(`\r\x1b[2K  \x1b[2m● Executing: ${parsed.command}\x1b[0m`);
          const executeFn = obsidianTools.find(t => t.name === 'execute_obsidian_cli').execute;
          const result = await executeFn(parsed);
          console.log(`\n  ✔ ${result.trim().replace(/\\n/g, '\n  ')}\n`);
        } else {
          console.log(`\n  [Debug] Parsed JSON missing command:`, parsed);
          console.log(`\n  ✔ Done.\n`);
        }
      } else {
         console.log(`\n  [Debug] Response did not contain JSON blocks: ${response}`);
         console.log(`\n  ✔ Done.\n`);
      }
    } catch (e) {
      console.log(`\n  [Debug] Caught error: ${e.message}`);
      console.log(`\n  ✔ Done.\n`);
    }
  }
}
