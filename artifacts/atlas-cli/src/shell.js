#!/usr/bin/env node

/**
 * AtlasOS Interactive Shell
 * 
 * A Claude Code–style persistent REPL for AtlasOS.
 * Launch with: atlas shell
 */

import readline from 'node:readline';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INDEX_PATH = path.join(ROOT, 'src', 'index.js');
const HISTORY_FILE = path.join(ROOT, '.atlas-shell-history.json');
const VERSION = '1.0.0';

// ─── Colors ──────────────────────────────────────────────────
const C = {
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  bold: '\x1b[1m',
  italic: '\x1b[3m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  gray: '\x1b[90m',
  bgGray: '\x1b[100m',
  bgSubtle: '\x1b[48;5;250m',   // changed to a lighter grey so black text is visible
  brightWhite: '\x1b[97m',
  brightGreen: '\x1b[92m',
  bgCyan: '\x1b[46m',
  black: '\x1b[30m',
  pureBlack: '\x1b[38;5;16m',
  bgLightGreen: '\x1b[48;5;193m',
};

// ─── Half-Block Mascot Banner ────────────────────────────────────────────
function printBanner() {
  const logo = [
    `        \x1b[92m██\x1b[0m        `,
    `        \x1b[32m██\x1b[0m        `,
    `      \x1b[92m██████\x1b[0m      `,
    `  \x1b[92m██████████████\x1b[0m  `,
    `\x1b[32m██\x1b[92m██\x1b[90m██████████\x1b[92m██\x1b[32m██\x1b[0m`,
    `\x1b[32m██\x1b[92m██\x1b[90m██\x1b[92m██\x1b[90m██\x1b[92m██\x1b[90m██\x1b[92m██\x1b[32m██\x1b[0m`,
    `\x1b[32m██\x1b[92m██\x1b[90m██████████\x1b[92m██\x1b[32m██\x1b[0m`,
    `  \x1b[92m██████████████\x1b[0m  `,
    `    \x1b[32m██\x1b[0m  \x1b[32m██\x1b[0m  \x1b[32m██\x1b[0m    `
  ];
  
  let modelName = 'qwen2.5:3b';
  try {
    const envData = fs.readFileSync(path.join(ROOT, '.env'), 'utf8');
    const match = envData.match(/OLLAMA_MODEL=(.*)/);
    if (match) modelName = match[1].trim();
  } catch (e) {}

  const textLines = [
    `${C.bold}AtlasOS CLI${C.reset} ${C.dim}v${VERSION}${C.reset}`,
    `${C.dim}${modelName}${C.reset} ${C.gray}•${C.reset} ${C.dim}Local Intelligence${C.reset}`,
    `${C.dim}${process.cwd()}${C.reset}`,
    '',
    `${C.dim}Type ${C.white}/help${C.dim} for commands, ${C.white}/quit${C.dim} to exit.${C.reset}`
  ];

  const offset = 3;
  const totalLines = Math.max(logo.length, textLines.length + offset);
  console.log('');
  for (let i = 0; i < totalLines; i++) {
    const left = logo[i] || '                  ';
    const offsetIndex = i - offset;
    const right = offsetIndex >= 0 ? (textLines[offsetIndex] || '') : '';
    console.log(` ${left}    ${right}`);
  }
}

// ─── Shell History ───────────────────────────────────────────
function loadHistory() {
  try {
    if (fs.existsSync(HISTORY_FILE)) {
      return JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8'));
    }
  } catch {}
  return [];
}

function saveHistory(history) {
  try {
    fs.writeFileSync(HISTORY_FILE, JSON.stringify(history.slice(-200)));
  } catch {}
}

// ─── Execute Atlas Command ───────────────────────────────────
// Creative timer verbs, rotated each command
const TIMER_VERBS = [
  'Processed', 'Computed', 'Resolved', 'Synthesized', 'Executed',
  'Analyzed', 'Rendered', 'Compiled', 'Dispatched', 'Evaluated',
];
let verbIndex = 0;

let isCommandRunning = false;

function runAtlasCommand(input) {
  return new Promise((resolve) => {
    isCommandRunning = true;
    const startTime = Date.now();
    const args = parseShellArgs(input);

    const verb = TIMER_VERBS[verbIndex % TIMER_VERBS.length];
    verbIndex++;

    // Print the bullet before the child takes over stdout
    process.stdout.write(`${C.brightGreen}●${C.reset} `);

    const child = spawn('node', [INDEX_PATH, ...args], {
      cwd: process.cwd(),
      env: process.env,
      stdio: 'inherit'
    });

    child.on('close', (code) => {
      const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

      // Timer line like Claude Code
      console.log('');
      console.log(`${C.dim}✻ ${verb} in ${elapsed}s${C.reset}`);

      isCommandRunning = false;
      resolve();
    });
  });
}

// ─── Parse shell arguments (respect quotes) ──────────────────
function parseShellArgs(input) {
  const args = [];
  let current = '';
  let inDouble = false;
  let inSingle = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];

    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      continue;
    }
    if (ch === ' ' && !inDouble && !inSingle) {
      if (current) {
        args.push(current);
        current = '';
      }
      continue;
    }
    current += ch;
  }
  if (current) args.push(current);
  return args;
}

// ─── Slash commands (shell-only) ─────────────────────────────
function handleSlashCommand(input) {
  const cmd = input.toLowerCase().trim();

  if (cmd === '/quit' || cmd === '/exit' || cmd === '/q') {
    console.log(`\n  ${C.brightGreen}Atlas:${C.reset} ${C.dim}Stay focused. See you soon.${C.reset}\n`);
    process.exit(0);
  }

  if (cmd === '/clear' || cmd === '/cls') {
    console.clear();
    printBanner();
    return true;
  }

  if (cmd === '/help' || cmd === '/h') {
    console.log('');
    console.log(`  ${C.bold}${C.brightGreen}Shell Commands${C.reset}`);
    console.log(`  ${C.white}/clear${C.reset}${C.dim}     Clear screen${C.reset}`);
    console.log(`  ${C.white}/quit${C.reset}${C.dim}      Exit the Atlas shell${C.reset}`);
    console.log(`  ${C.white}/history${C.reset}${C.dim}   Show command history${C.reset}`);
    console.log(`  ${C.white}/help${C.reset}${C.dim}      Show this help${C.reset}`);
    console.log('');
    
    console.log(`  ${C.bold}${C.brightGreen}Atlas Mentions${C.reset} ${C.dim}(Type anywhere in your prompt)${C.reset}`);
    console.log(`  ${C.magenta}@obsidian${C.reset}${C.dim}    Query your permanent Second Brain notes${C.reset}`);
    console.log(`  ${C.magenta}@capture${C.reset}${C.dim}     Save a quick raw thought to your inbox${C.reset}`);
    console.log(`  ${C.magenta}@reflect${C.reset}${C.dim}     Query your daily/weekly journals${C.reset}`);
    console.log('');

    console.log(`  ${C.bold}${C.brightGreen}Atlas Commands${C.reset} ${C.dim}(Type without "atlas" prefix)${C.reset}`);
    
    console.log(`  ${C.bold}${C.cyan}--- Overview & Planning ---${C.reset}`);
    console.log(`  ${C.white}monitor${C.reset}${C.dim}        Live updating dashboard with clock and upcoming events${C.reset}`);
    console.log(`  ${C.white}calendar${C.reset}${C.dim}       View timeline of tasks and Google Calendar events (alias: 'cal')${C.reset}`);
    console.log(`  ${C.white}today${C.reset}${C.dim}          Your daily briefing: habits, tasks, and overdue items${C.reset}`);
    console.log(`  ${C.white}tasks${C.reset}${C.dim}          List and interactively manage your todo tasks${C.reset}`);
    console.log(`  ${C.white}schedule${C.reset}${C.dim}       Plan your day with time-blocking${C.reset}`);
    console.log(`  ${C.white}projects${C.reset}${C.dim}       List projects and drill down into tasks${C.reset}`);
    console.log(`  ${C.white}goals${C.reset}${C.dim}          List life goals and drill down into projects${C.reset}`);
    console.log(`  ${C.white}map${C.reset}${C.dim}            Launch the visual Graph Explorer (Map)${C.reset}`);
    console.log(`  ${C.white}connect${C.reset}${C.dim}        Interactive wizard to link Tasks ↔ Projects ↔ Goals${C.reset}`);
    
    console.log(`  ${C.bold}${C.cyan}--- Focus & Habits ---${C.reset}`);
    console.log(`  ${C.white}widget${C.reset}${C.dim}         Launch the floating desktop timer widget${C.reset}`);
    console.log(`  ${C.white}start 2${C.reset}${C.dim}        Start Pomodoro for task #2 (or 'now' for task #1)${C.reset}`);
    console.log(`  ${C.white}done 2${C.reset}${C.dim}         Mark task #2 as complete${C.reset}`);
    console.log(`  ${C.white}status${C.reset}${C.dim}         Check active Pomodoro (alias: 'p')${C.reset}`);
    console.log(`  ${C.white}watch${C.reset}${C.dim}          Live Pomodoro countdown UI${C.reset}`);
    console.log(`  ${C.white}finish${C.reset}${C.dim}         Save current focus session early${C.reset}`);
    console.log(`  ${C.white}break 5${C.reset}${C.dim}        5-minute break timer${C.reset}`);
    console.log(`  ${C.white}habits${C.reset}${C.dim}         Show habit checklist${C.reset}`);
    console.log(`  ${C.white}habit log 2${C.reset}${C.dim}    Log habit #2 as completed for today${C.reset}`);
    console.log(`  ${C.white}habit miss 2${C.reset}${C.dim}   Log habit #2 as missed for today${C.reset}`);

    console.log(`  ${C.bold}${C.cyan}--- Journal & Intelligence ---${C.reset}`);
    console.log(`  ${C.white}journal${C.reset}${C.dim}        Open Journal (Voice/Text Captures)${C.reset}`);
    console.log(`  ${C.white}capture <text>${C.reset}${C.dim} Quick save a thought to your inbox (alias: 'c')${C.reset}`);
    console.log(`  ${C.white}eod${C.reset}${C.dim}            Run the End of Day reflection${C.reset}`);
    console.log(`  ${C.white}daily review${C.reset}${C.dim}   Start the guided daily review workflow${C.reset}`);
    console.log(`  ${C.white}stats${C.reset}${C.dim}          View your productivity analytics${C.reset}`);
    console.log(`  ${C.white}ask "query"${C.reset}${C.dim}    Ask your local Obsidian-aware AI agent${C.reset}`);
    console.log(`  ${C.white}remember <fact>${C.reset}${C.dim} Tell Atlas to remember a fact permanently${C.reset}`);
    console.log(`  ${C.white}do <text>${C.reset}${C.dim}        Execute a command using natural language${C.reset}`);
    
    console.log('');
    console.log(`  ${C.bold}${C.brightGreen}Natural Language (Examples)${C.reset}`);
    console.log(`  ${C.white}start the second task${C.reset}`);
    console.log(`  ${C.white}how many tasks did I finish today?${C.reset}`);
    console.log(`  ${C.white}remember that my dog is named Max ${C.magenta}@capture${C.reset}`);
    console.log('');
    return true;
  }

  if (cmd === '/history') {
    const history = loadHistory();
    if (!history.length) {
      console.log(`  ${C.dim}No history yet.${C.reset}`);
    } else {
      console.log('');
      console.log(`  ${C.bold}${C.brightGreen}Recent Commands${C.reset} ${C.dim}(last 20)${C.reset}`);
      history.slice(-20).forEach((h, i) => {
        console.log(`  ${C.gray}${String(i + 1).padStart(3)}.${C.reset} ${h}`);
      });
    }
    console.log('');
    return true;
  }

  return false;
}

// ─── Main REPL ───────────────────────────────────────────────
async function startShell() {
  printBanner();

  const history = loadHistory();

  // Slash command definitions for the autocomplete menu
  const slashCommands = [
    { cmd: '/help', desc: 'Show all commands and examples' },
    { cmd: '/history', desc: 'Show recent command history' },
    { cmd: '/clear', desc: 'Clear the terminal screen' },
    { cmd: '/quit', desc: 'Exit Atlas shell' },
    { cmd: '/exit', desc: 'Exit Atlas shell' },
  ];

  const mentionCommands = [
    { cmd: '@obsidian', desc: 'Query permanent Second Brain notes' },
    { cmd: '@obd', desc: 'Query permanent Second Brain notes (alias)' },
    { cmd: '@capture', desc: 'Save as a quick raw thought' },
    { cmd: '@reflect', desc: 'Query daily/weekly journals' },
    { cmd: '@journal', desc: 'Query daily/weekly journals (alias)' }
  ];
  let selectedIndex = 0;
  let currentMatches = [];

  // Helper: draw the entire prompt area
  function drawPromptArea() {
    const cols = process.stdout.columns || 80;
    const dividerTop = `${C.gray}${'─'.repeat(cols)}${C.reset}`;
    
    // Line 1: empty
    // Line 2: top divider
    // Line 3: empty prompt line
    // Lines 4-9: 6 empty lines for status/menu
    process.stdout.write(`\n${dividerTop}\n\x1b[2K\n\x1b[2K\n\x1b[2K\n\x1b[2K\n\x1b[2K\n\x1b[2K\n\x1b[2K`);
    // Cursor is now on Line 9. Move UP 6 lines to Line 3 (the empty prompt line).
    process.stdout.write('\x1b[6F');
  }

  function clearPromptAreaAfterEnter(input = '') {
    const cols = process.stdout.columns || 80;
    // Calculate how many terminal lines the prompt (❯ ) plus the input took up
    const numLines = Math.ceil((input.length + 2) / cols);
    let moveUp = '';
    for (let i = 0; i < numLines; i++) {
      moveUp += '\x1b[1A\x1b[2K';
    }
    
    process.stdout.write(
      '\x1b[J' +         // Clear everything below the prompt (status/menu)
      moveUp +           // Move up and clear all lines of the user's input
      '\x1b[1G'          // Move to column 1
    );
  }

  // --- Dynamic Live Timer ---
  function getPomodoroStatus() {
    try {
      const stateFile = path.join(ROOT, '.atlas-pomodoro.json');
      if (!fs.existsSync(stateFile)) return `type /help for commands`;
      const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
      
      const left = Math.max(0, Math.ceil((new Date(state.endsAt).getTime() - Date.now()) / 1000));
      if (left <= 0) return `${C.green}COMPLETE${C.reset} ${state.taskTitle} - type finish to save`;
      
      const m = Math.floor(left / 60).toString().padStart(2, '0');
      const s = (left % 60).toString().padStart(2, '0');
      const icon = state.type === 'break' ? '☕' : '⏱️';
      const label = state.type === 'break' ? 'BREAK' : 'FOCUS';
      
      const sessionStr = state.sessionStr ? `${C.dim}${state.sessionStr}${C.reset}` : '';
      return `${icon} ${C.brightGreen}${label}${C.reset} ${state.taskTitle} ${sessionStr} (${m}:${s})`;
    } catch {
      return `type /help for commands`;
    }
  }

  function updateDynamicStatusBar() {
    if (isCommandRunning) return;
    
    const tokens = rl.line ? rl.line.split(' ') : [];
    const lastToken = tokens.length > 0 ? tokens[tokens.length - 1].toLowerCase() : '';
    const isSlashMenu = rl.line && rl.line.startsWith('/');
    const isMentionMenu = !isSlashMenu && lastToken.startsWith('@');
    
    // Auto-complete menu for slash commands and mentions
    if (isSlashMenu || isMentionMenu) {
      if (isSlashMenu) {
        currentMatches = slashCommands.filter(c => c.cmd.startsWith(rl.line.toLowerCase()));
      } else {
        currentMatches = mentionCommands.filter(c => c.cmd.startsWith(lastToken));
      }

      if (currentMatches.length > 0) {
        if (selectedIndex >= currentMatches.length) selectedIndex = 0;
        if (selectedIndex < 0) selectedIndex = currentMatches.length - 1;
        
        let menu = `\x1b[s\x1b[1B\r`; // save, move down 1 line (below prompt)
        currentMatches.slice(0, 5).forEach((m, i) => {
          if (i === selectedIndex) {
            menu += `\x1b[102m\x1b[30m ${m.cmd.padEnd(12)} ${m.desc} \x1b[0m\x1b[K\n\r`;
          } else {
            const color = isSlashMenu ? C.cyan : C.magenta;
            menu += ` ${color}${m.cmd.padEnd(12)}${C.reset} ${C.dim}${m.desc}${C.reset} \x1b[K\n\r`;
          }
        });
        menu += `\x1b[J\x1b[u`; // clear remainder of screen below, restore cursor
        process.stdout.write(menu);
        return;
      }
    } else {
      currentMatches = [];
    }

    const status = getPomodoroStatus();
    // Save cursor, move down 1 line, carriage return, clear line, print status, clear below, restore cursor
    process.stdout.write(`\x1b[s\x1b[1B\r\x1b[2K  ${C.dim}${status}${C.reset}\n\r\x1b[J\x1b[u`);
  }

  // Start the background poll
  setInterval(updateDynamicStatusBar, 1000);

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: `${C.bold}${C.brightGreen}❯${C.reset} `,
    historySize: 200,
    history: history.slice(-200),
    completer: (line) => {
      const commands = [
        'tasks', 'start', 'done', 'complete', 'status', 'watch',
        'finish', 'cancel', 'break', 'repeat', 'now', 'capture',
        'habits', 'habit log', 'habit miss', 'ask', 'do', 'today', 
        'projects', 'goals', 'map', 'connect', 'schedule', 'calendar', 'calender', 'cal',
        'journal', 'eod', 'daily review', 'stats', 'remember', 'widget', 'monitor', 'live',
        '/help', '/quit', '/clear', '/history', '/exit',
      ];
      const hits = commands.filter(c => c.startsWith(line.toLowerCase()));
      return [hits.length ? hits : commands, line];
    },
  });

  // Intercept keypresses for autocomplete navigation
  process.stdin.on('keypress', (char, key) => {
    if (isCommandRunning) return;
    
    const tokens = rl.line ? rl.line.split(' ') : [];
    const lastToken = tokens.length > 0 ? tokens[tokens.length - 1].toLowerCase() : '';
    const isSlashMenu = rl.line && rl.line.startsWith('/');
    const isMentionMenu = !isSlashMenu && lastToken.startsWith('@');
    
    if ((isSlashMenu || isMentionMenu) && currentMatches.length > 0 && key) {
      if (key.name === 'up') {
        selectedIndex--;
        updateDynamicStatusBar();
        return;
      }
      if (key.name === 'down') {
        selectedIndex++;
        updateDynamicStatusBar();
        return;
      }
      if (key.name === 'tab' || key.name === 'right') {
        if (currentMatches[selectedIndex]) {
          const match = currentMatches[selectedIndex].cmd;
          if (isSlashMenu) {
            rl.write(null, { ctrl: true, name: 'u' }); // clear current line in readline buffer
            rl.write(match + ' ');
          } else if (isMentionMenu) {
            tokens.pop();
            tokens.push(match);
            const newLine = tokens.join(' ') + ' ';
            rl.write(null, { ctrl: true, name: 'u' }); // clear current line in readline buffer
            rl.write(newLine);
          }
          updateDynamicStatusBar();
        }
        return;
      }
    }
    
    // Always trigger a UI update on keystroke to feel instantaneous
    setTimeout(updateDynamicStatusBar, 10);
  });

  // Initial draw
  drawPromptArea();
  rl.prompt();

  rl.on('line', async (rawLine) => {
    // Intercept Enter key if they are using the autocomplete menu
    const tokens = rawLine ? rawLine.split(' ') : [];
    const lastToken = tokens.length > 0 ? tokens[tokens.length - 1].toLowerCase() : '';
    const isSlashMenu = rawLine.startsWith('/');
    const isMentionMenu = !isSlashMenu && lastToken.startsWith('@');
    
    if (currentMatches.length > 0 && selectedIndex >= 0) {
      const match = currentMatches[selectedIndex].cmd;
      
      // For slash commands, only autocomplete if they haven't finished typing the word.
      const shouldAutocompleteSlash = isSlashMenu && rawLine.trim() !== match;
      // For mentions, ALWAYS autocomplete when hitting Enter so they can continue typing their query!
      const shouldAutocompleteMention = isMentionMenu;
      
      if (shouldAutocompleteSlash || shouldAutocompleteMention) {
        // Clear the new line readline just made
        process.stdout.write('\x1b[1A\x1b[2K');
        
        // Restore the prompt
        rl.prompt();
        
        if (isSlashMenu) {
          rl.write(match + ' ');
        } else if (isMentionMenu) {
          tokens.pop();
          tokens.push(match);
          rl.write(tokens.join(' ') + ' ');
        }
        
        currentMatches = [];
        updateDynamicStatusBar();
        return; // DO NOT execute the command yet!
      }
    }

    const input = rawLine.trim();

    if (!input) {
      drawPromptArea();
      rl.prompt();
      return;
    }

    clearPromptAreaAfterEnter(input);

    // Save to history
    history.push(input);
    saveHistory(history);

    // Handle slash commands internally
    if (input.startsWith('/')) {
      const handled = handleSlashCommand(input);
      if (handled) {
        drawPromptArea();
        rl.prompt();
        return;
      }
    }

    const cols = process.stdout.columns || 80;

    // Render user input as a full-width subtle bar, highlighting @mentions
    const highlightedInput = input.replace(/(@obsidian|@obd|@capture|@reflect|@journal)\b/gi, (match) => {
      // Temporarily switch from black (30) to magenta (35), print the match, then back to black
      return `\x1b[35m${match}\x1b[30m`; 
    });
    const inputText = `\u276f ${highlightedInput}`;
    
    // padWidth calculation uses the RAW length to ensure perfect full-width alignment
    const padWidth = Math.max(0, cols - (2 + input.length)); 
    console.log(`${C.bgLightGreen}${C.black}${C.bold}${inputText}${' '.repeat(padWidth)}${C.reset}`);

    // Execute the command via atlas-cli
    rl.pause();
    if (process.stdin.isTTY) process.stdin.setRawMode(false);
    
    await runAtlasCommand(input);
    
    if (process.stdin.isTTY) process.stdin.setRawMode(true);
    rl.resume();

    console.log('');

    // Re-draw for next input
    drawPromptArea();
    rl.prompt();
  });

  rl.on('close', () => {
    console.log(`\n  ${C.brightGreen}Atlas:${C.reset} ${C.dim}Stay focused. See you soon.${C.reset}\n`);
    process.exit(0);
  });

  // Handle Ctrl+C gracefully
  rl.on('SIGINT', () => {
    // When SIGINT happens, cursor is on the Prompt line (no Enter was pressed).
    // We clear the Bottom Divider and Status line below it.
    process.stdout.write('\x1b[1B\x1b[2K\x1b[1B\x1b[2K\x1b[2A');
    console.log(`\n  ${C.dim}(Use /quit to exit)${C.reset}`);
    drawPromptArea();
    rl.prompt();
  });
}

startShell();
