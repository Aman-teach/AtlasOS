import process from 'node:process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import enquirer from 'enquirer'; // Already in package.json
import { obsidianTools, initObsidian } from './obsidian.js';

const { prompt: promptUser } = enquirer;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
initObsidian();
const MEMORY_FILE = path.join(ROOT, '.atlas-memory.json');
// We will extract colors into this file or just define them here for now
const C = {
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  brightGreen: '\x1b[92m',
  yellow: '\x1b[33m'
};

// The core agent loop
export async function runAgent(prompt, ollamaUrl, model, availableTools = [], systemOverride = null, noMemory = false) {
  const tools = availableTools.map(t => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters
    }
  }));

  const toolNames = availableTools.map(t => t.name).join(', ');

  // Parse @mentions
  let mentionOverride = '';
  const lowerPrompt = prompt.toLowerCase();
  
  if (lowerPrompt.includes('@obsidian') || lowerPrompt.includes('@obd')) {
    mentionOverride = `\n\n[SYSTEM OVERRIDE: The user explicitly mentioned @obsidian. YOU MUST prioritize using the Obsidian tools (especially search_obsidian_content for finding buried facts) to answer this query. Do NOT guess or use Appwrite unless strictly necessary.]`;
  } else if (lowerPrompt.includes('@capture')) {
    mentionOverride = `\n\n[SYSTEM OVERRIDE: The user explicitly mentioned @capture. Treat this input as a raw thought or idea and prioritize saving it as a "captures" record in the Appwrite database using query_database or an equivalent tool.]`;
  } else if (lowerPrompt.includes('@reflect') || lowerPrompt.includes('@journal')) {
    mentionOverride = `\n\n[SYSTEM OVERRIDE: The user explicitly mentioned @reflect or @journal. Prioritize checking daily/weekly reflection notes or querying Appwrite for the user's completed tasks today.]`;
  }

  const defaultSystem = `You are Atlas, an advanced OS-level AI agent and productivity assistant.
The current date and time is: ${new Date().toISOString()}.
You have access to the following tools: ${toolNames}.

CRITICAL DATA ARCHITECTURE (Disambiguation):
1. **Captures** (Appwrite Database): Random ideas, long brain dumps, and ephemeral thoughts.
2. **Reflections** (Appwrite Database): Structured nightly reviews, daily/weekly task logs.
3. **Obsidian Vault** (Local File System): The permanent "Second Brain" for long-term structured knowledge, facts, and deep context.

CRITICAL BEHAVIORAL RULES:
1. NEVER assume you know the user's current context. Use your tools to look it up!
2. If the user shares a random idea or long thought, treat it as a Capture.
3. If the user asks about their day or task completion, query the Reflections or tasks in Appwrite.
4. If the user asks for deep knowledge, facts, or permanent notes, use Obsidian tools. You have full access to the official Obsidian CLI via execute_obsidian_cli. You can use it to read, search, and manage tasks. IMPORTANT: To create a new folder, you MUST use execute_obsidian_cli to create a file inside it (e.g. command 'create path="Content Ideas/placeholder.md"'). The Obsidian CLI will create the folder automatically.
5. If you learn a permanent new fact about the user, USE write_obsidian_note to save it into "Atlas_Memory/Facts/".

COMMUNICATION STYLE:
You are a highly competent OS-level AI agent and a stringent writing editor that removes all signs of AI-generated text. 
1. Identify and avoid AI patterns (significance inflation, promotional language, vague attributions, -ing phrases, em dash overuse, emoji decoration, sycophantic tone, filler phrases, excessive hedging, generic conclusions).
2. Use natural alternatives instead of robotic formatting.
3. Add personality — opinions, varied rhythm, specificity, and first-person where appropriate.
Signs to ELIMINATE:
• "serves as", "stands as", "testament to", "pivotal moment", "evolving landscape"
• "nestled", "breathtaking", "vibrant", "groundbreaking", "renowned"
• "It's not just X; it's Y" parallelisms
• Rule of three overuse and synonym cycling
• Chatbot artifacts ("I hope this helps!", "Great question!", "Sure!")
• Knowledge-cutoff disclaimers
Replace all of the above with: specific details, concrete examples, simple constructions, varied sentence structure, and a genuine human voice.`;

  let finalSystem = systemOverride || defaultSystem;
  if (systemOverride && tools.length > 0) {
    finalSystem = `You have access to the following tools: ${toolNames}.\n\n` + finalSystem;
  }

  const messages = [
    {
      role: 'system',
      content: finalSystem
    }
  ];

  let memory = [];
  if (!noMemory) {
    try {
      if (fs.existsSync(MEMORY_FILE)) {
        memory = JSON.parse(fs.readFileSync(MEMORY_FILE, 'utf8'));
      }
    } catch (e) {
      // ignore
    }
  }
  
  // Inject the mention override directly into the user's prompt
  const finalPrompt = mentionOverride ? `${prompt}${mentionOverride}` : prompt;
  messages.push(...memory);
  messages.push({ role: 'user', content: finalPrompt });

  console.log(`\n  ${C.dim}● Atlas is thinking...${C.reset}`);

  let isDone = false;
  let finalResponse = '';
  let toolCount = 0;

  while (!isDone) {
    const payload = {
      model: model,
      messages: messages,
      stream: false,
      options: { temperature: 0 },
    };

    if (tools.length > 0) {
      payload.tools = tools;
    }

    try {
      const res = await fetch(`${ollamaUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error(`Ollama failed: ${res.status} ${await res.text()}`);
      }

      const data = await res.json();
      const message = data.message;
      messages.push(message); // add assistant's response to memory

      if (message.tool_calls && message.tool_calls.length > 0) {
        // The model decided to call a tool!
        for (const call of message.tool_calls) {
          const fn = call.function;
          const toolDef = availableTools.find(t => t.name === fn.name);
          
          if (toolDef) {
            toolCount++;
            let argStr = JSON.stringify(fn.arguments);
            if (argStr.length > 50) argStr = argStr.substring(0, 47) + '...';
            
            // Risk level check
            if (toolDef.requiresConfirmation || toolDef.risk === 'confirmation' || toolDef.risk === 'destructive') {
               process.stdout.write(`\r\x1b[2K`); // Clear thinking line
               console.log(`\n${C.yellow}⚠️  Atlas wants to execute a sensitive action:${C.reset}`);
               console.log(`${C.dim}Tool: ${fn.name}${C.reset}`);
               console.log(`${C.dim}Arguments: ${JSON.stringify(fn.arguments, null, 2)}${C.reset}\n`);
               
               const response = await promptUser({
                 type: 'confirm',
                 name: 'confirm',
                 message: 'Allow execution?',
                 initial: false
               });
               
               if (!response.confirm) {
                 messages.push({
                   role: 'tool',
                   content: `Execution denied by user.`
                 });
                 console.log(`\n  ${C.dim}● Atlas is thinking...${C.reset}`);
                 continue; // Skip execution
               }
               console.log(`\n  ${C.dim}● Atlas is thinking...${C.reset}`);
            } else {
               process.stdout.write(`\r\x1b[2K  ${C.dim}● Running tool: ${fn.name}(${argStr})${C.reset}`);
            }

            try {
              const result = await toolDef.execute(fn.arguments);
              messages.push({
                role: 'tool',
                content: typeof result === 'string' ? result : JSON.stringify(result)
              });
            } catch (err) {
              messages.push({
                role: 'tool',
                content: `Error executing tool: ${err.message}`
              });
            }
          } else {
            messages.push({
              role: 'tool',
              content: `Tool ${fn.name} not found.`
            });
          }
        }
        // Loop continues, sending the tool results back to the LLM
      } else {
        // No tool calls, this is the final answer
        finalResponse = message.content;
        isDone = true;
      }
    } catch (e) {
      console.error(`  ${C.red}Agent Error:${C.reset} ${e.message}`);
      isDone = true;
    }
  }

  // Clear the tool line (or empty line) and the "Atlas is thinking..." line
  process.stdout.write('\r\x1b[2K\x1b[1A\x1b[2K'); 
  
  if (toolCount > 0) {
    console.log(`  ${C.dim}⚗️  Gathered context using ${toolCount} tool${toolCount > 1 ? 's' : ''}${C.reset}\n`);
  }
  
  // Save conversational memory
  if (finalResponse && !noMemory) {
    memory.push({ role: 'user', content: prompt });
    memory.push({ role: 'assistant', content: finalResponse });
    
    // Keep only last 10 turns (20 messages) to avoid overflowing context
    if (memory.length > 20) memory = memory.slice(memory.length - 20);
    
    try {
      fs.writeFileSync(MEMORY_FILE, JSON.stringify(memory));
    } catch (e) {}
  }
  
  return finalResponse;
}
