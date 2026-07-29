#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import notifier from 'node-notifier';
import { runAgent } from './agent.js';
import { obsidianTools } from './obsidian.js';
import { buildDatabaseTools } from './tools/database.js';
import { selectTask, taskActionMenu, editTaskPrompt, createTaskPrompt, habitMenu, habitActionMenu, createHabitPrompt } from './interactive.js';
import { C, shortId, formatTime, formatClock } from './utils.js';
import { initApi, getTags } from './api.js';
import { listProjects } from './projects.js';
import { listGoals } from './goals.js';
import { startMonitor } from './monitor.js';
import { showGraphMap } from './map.js';
import { connectWizard } from './connect.js';
import { journalMenu, interactiveEod } from './journal.js';
import { showSchedule } from './schedule.js';
import { showStats } from './stats.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
loadEnv(path.join(ROOT, '.env'));

const cfg = {
  endpoint: env('APPWRITE_ENDPOINT', 'https://sgp.cloud.appwrite.io/v1').replace(/\/$/, ''),
  projectId: env('APPWRITE_PROJECT_ID'),
  databaseId: env('APPWRITE_DATABASE_ID', 'atlas_os_db'),
  apiKey: env('APPWRITE_API_KEY'),
  userId: env('APPWRITE_USER_ID'),
  ollamaUrl: env('OLLAMA_URL', 'http://localhost:11434').replace(/\/$/, ''),
  ollamaModel: env('OLLAMA_MODEL', 'qwen2.5:3b'),
  deepgramApiKey: env('DEEPGRAM_API_KEY'),
  obsidian: {
    vaultName: env('OBSIDIAN_VAULT_NAME', "Aman's Mind"),
    vaultPath: env('OBSIDIAN_VAULT_PATH'),
    readFolders: env('OBSIDIAN_READ_FOLDERS', '').split(',').filter(Boolean).map(s => s.trim()),
    writeFolders: env('OBSIDIAN_WRITE_FOLDERS', '').split(',').filter(Boolean).map(s => s.trim()),
    protectedFolders: env('OBSIDIAN_PROTECTED_FOLDERS', '').split(',').filter(Boolean).map(s => s.trim())
  }
};
initApi(cfg);

const TASK_LIST_LIMIT = 15;
const POMO_STATE_FILE = path.join(ROOT, '.atlas-pomodoro.json');

let args = process.argv.slice(2);
if (args[0] && args[0].toLowerCase() === 'atlas') {
  args.shift();
}
const cmd = (args.shift() || 'today').toLowerCase();

main().catch((error) => {
  console.error(`${C.red}Atlas error:${C.reset} ${error.message}`);
  process.exitCode = 1;
});

async function main() {
  if (/^\d+$/.test(cmd)) return startTask(cmd, parseFlags(args));
  if (['help', '-h', '--help'].includes(cmd)) return help();
  if (['projects', 'p'].includes(cmd) && args.length === 0) return listProjects(); // Check args.length to avoid conflict with `p` for pomodoroStatus if needed, or just map projects
  if (['projects'].includes(cmd)) return listProjects();
  if (['goals', 'g'].includes(cmd)) return listGoals();
  if (['schedule', 'plan', 'planner', 'calendar', 'calender', 'cal'].includes(cmd)) return showSchedule();
  if (['stats', 'dashboard'].includes(cmd)) return showStats();
  if (['monitor', 'live'].includes(cmd)) return startMonitor();
  if (['map', 'graph'].includes(cmd)) return showGraphMap();
  if (['connect', 'link'].includes(cmd)) return connectWizard();
  if (['journal', 'capture', 'brain'].includes(cmd)) return journalMenu(cfg);
  if (cmd === 'eod' || (cmd === 'journal' && args.includes('--eod'))) return interactiveEod(cfg);
  if (cmd === 'widget') {
    const { spawn } = await import('node:child_process');
    const widgetDir = path.join(ROOT, '..', 'atlas-widget');
    const electronPath = process.platform === 'win32'
      ? path.join(widgetDir, 'node_modules', 'electron', 'dist', 'electron.exe')
      : path.join(widgetDir, 'node_modules', '.bin', 'electron');
      
    const child = spawn(electronPath, ['.'], { 
      cwd: widgetDir, 
      detached: true, 
      stdio: 'ignore'
    });
    child.unref();
    return console.log(`${C.brightGreen}Widget launched!${C.reset}`);
  }
  if (['shell', 'sh', 'repl'].includes(cmd)) {
    const { execFile } = await import('node:child_process');
    const shellPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'shell.js');
    const child = execFile('node', [shellPath], { stdio: 'inherit', cwd: process.cwd(), env: process.env });
    await new Promise((resolve) => child.on('close', resolve));
    return;
  }
  if (['tasks', 't'].includes(cmd)) return listTasks();
  if (['today', 'update', 'u'].includes(cmd)) return dailyUpdate();
  if (['start', 's'].includes(cmd)) return routeStartCommand(args);
  if (['status', 'st', 'p'].includes(cmd)) return pomodoroStatus();
  if (['watch', 'w'].includes(cmd)) return watchPomodoro();
  if (['cancel', 'stop'].includes(cmd)) return cancelPomodoro();
  if (['pause'].includes(cmd)) return pausePomodoro();
  if (['resume', 'unpause'].includes(cmd)) return resumePomodoro();
  if (['finish', 'f'].includes(cmd)) return finishPomodoro(parseFlags(args));
  if (['break', 'b'].includes(cmd)) return startBreak(args[0]);
  if (['repeat', 'r'].includes(cmd)) return repeatPomodoro(parseFlags(args));
  if (['now', 'n'].includes(cmd)) return startTask('1', parseFlags(args));
  if (['complete', 'done', 'd'].includes(cmd)) return routeDoneCommand(args);
  if (['capture', 'cap', 'c'].includes(cmd)) return capture(args.join(' '));
  if (['habits', 'h'].includes(cmd)) return listHabits();
  if (cmd === 'habit' && args[0] === 'log') return logHabit(args[1], args[2] || 'completed');
  if (cmd === 'habit' && args[0] === 'miss') return logHabit(args[1], 'missed');
  if (['ask', 'ai'].includes(cmd)) return ask(args.join(' '));
  if (['daily', 'review'].includes(cmd)) {
    const { runDailyReview } = await import('./workflows/daily-review.js');
    // We pass an anonymous env function since env is defined further down in index.js
    return runDailyReview((key, fb) => process.env[key] || fb);
  }
  if (['obs', 'vault'].includes(cmd)) {
    const { runObsidianCli } = await import('./workflows/obsidian-cli.js');
    return runObsidianCli(args);
  }
  if (['remember', 'rem'].includes(cmd)) {
    const { runRemember } = await import('./workflows/remember.js');
    return runRemember(args.join(' '), (key, fb) => process.env[key] || fb);
  }
  if (['do', 'smart'].includes(cmd)) return smartCommand(args.join(' '));
  return smartCommand([cmd, ...args].join(" "));
}

async function smartCommand(text) {
  requireConfig();
  let phrase = String(text || '').trim();
  phrase = phrase.replace(/^atlas\s+/i, ''); // Strip 'atlas ' prefix if used inside REPL
  if (!phrase) throw new Error('Usage: atlas do "start the second task"');

  const context = await smartContext();
  const intent = await inferIntent(phrase, context);
  if (intent.action !== 'ask') {
    console.log(`${C.gray}Atlas understood:${C.reset} ${intent.action}${intent.target ? ` -> ${intent.target}` : ''}`);
  }
  return executeIntent(intent, phrase);
}

async function smartContext() {
  const [tasks, habits] = await Promise.all([
    listDocs('tasks').then((docs) => visibleTasks(docs.map(normalizeTask))).catch(() => []),
    listDocs('habits').catch(() => []),
  ]);
  return {
    tasks: tasks.map((t, i) => ({ number: i + 1, title: t.title, priority: t.priority, area: t.lifeAreaId, minutes: durationFor(t) })),
    habits: habits.map((h, i) => ({ number: i + 1, name: h.habitName || h.name || h.title })),
  };
}

async function inferIntent(phrase, context) {
  const quick = heuristicIntent(phrase);
  if (quick.confident) return quick.intent;

  // If heuristics aren't confident, bypass the old JSON routing and go straight to the Agent
  return { action: 'ask', target: phrase };
}

function heuristicIntent(phrase) {
  const text = phrase.toLowerCase().trim();
  const num = extractNumberWord(text);
  const intent = { action: 'ask', target: phrase };

  if (/^(today|update|dashboard|command center)$/.test(text)) return { confident: true, intent: { action: 'today' } };
  if (/^(tasks?|todo|list tasks?)$/.test(text)) return { confident: true, intent: { action: 'list_tasks' } };
  if (/^(habits?|checklist)$/.test(text)) return { confident: true, intent: { action: 'list_habits' } };
  if (/^(projects?|list projects?)$/.test(text)) return { confident: true, intent: { action: 'list_projects' } };
  if (/^(goals?|list goals?)$/.test(text)) return { confident: true, intent: { action: 'list_goals' } };
  if (/^(schedule|plan|planner|daily plan)$/.test(text)) return { confident: true, intent: { action: 'schedule' } };
  if (/^(stats|dashboard|analytics)$/.test(text)) return { confident: true, intent: { action: 'stats' } };
  if (/^(map|graph|network)$/.test(text)) return { confident: true, intent: { action: 'map' } };
  if (/^(connect|link)$/.test(text)) return { confident: true, intent: { action: 'connect' } };
  if (/^(status|running|pomodoro|timer)$/.test(text)) return { confident: true, intent: { action: 'status' } };
  if (/^(cancel|stop)$/.test(text)) return { confident: true, intent: { action: 'cancel' } };
  if (/^(finish|save)$/.test(text)) return { confident: true, intent: { action: 'finish' } };
  if (/^repeat$/.test(text)) return { confident: true, intent: { action: 'repeat' } };
  if (/^break\b/.test(text)) return { confident: true, intent: { action: 'break', minutes: num || 5 } };
  if (/^(capture|note|remember|inbox|journal)\b/.test(text)) return { confident: true, intent: { action: 'journal' } };
  if (/^widget$/.test(text)) return { confident: true, intent: { action: 'widget' } };
  if (/^habit\b/.test(text) && /\b(log|done|complete)\b/.test(text)) return { confident: true, intent: { action: 'log_habit', target: String(num || '') } };
  if (/^(done|complete|mark)\b/.test(text) && num) return { confident: true, intent: { action: 'complete_task', target: String(num) } };
  if (/^(start|focus|work on|begin)\b/.test(text) && num) return { confident: true, intent: { action: 'start_task', target: String(num) } };

  return { confident: false, intent };
}

function normalizeIntent(intent, phrase) {
  const action = String(intent?.action || 'ask').toLowerCase();
  return {
    action,
    target: intent?.target !== undefined ? String(intent.target) : undefined,
    minutes: intent?.minutes !== undefined ? Number(intent.minutes) : undefined,
    complete: Boolean(intent?.complete),
    phrase,
  };
}

async function executeIntent(intent, phrase) {
  switch (intent.action) {
    case 'today': return dailyUpdate();
    case 'list_tasks': return listTasks();
    case 'list_projects': return listProjects();
    case 'list_goals': return listGoals();
    case 'schedule':
    case 'plan':
    case 'calendar':
    case 'calender':
    case 'cal': return showSchedule();
    case 'monitor':
    case 'live': return startMonitor();
    case 'stats': return showStats();
    case 'map': return showGraphMap();
    case 'connect': return connectWizard();
    case 'start_task': return startTask(intent.target || '1', intent.minutes ? { min: intent.minutes } : {});
    case 'complete_task': return completeTask(intent.target || '1');
    case 'journal': return journalMenu(cfg);
    case 'list_habits': return listHabits();
    case 'log_habit': return logHabit(intent.target || '1');
    case 'status': return pomodoroStatus();
    case 'pause': return pausePomodoro();
    case 'resume': return resumePomodoro();
    case 'finish': return finishPomodoro({ complete: intent.complete });
    case 'cancel': return cancelPomodoro();
    case 'break': return startBreak(intent.minutes || 5);
    case 'repeat': return repeatPomodoro({});
    case 'widget': 
      const { spawn } = await import('node:child_process');
      const widgetDir = path.join(ROOT, '..', 'atlas-widget');
      const electronPath = process.platform === 'win32'
        ? path.join(widgetDir, 'node_modules', 'electron', 'dist', 'electron.exe')
        : path.join(widgetDir, 'node_modules', '.bin', 'electron');
      const child = spawn(electronPath, ['.'], { 
        cwd: widgetDir, 
        detached: true, 
        stdio: 'ignore'
      });
      child.unref();
      return console.log(`\x1b[92mWidget launched in the background!\x1b[0m`);
    case 'answer': return answerAtlas(intent.target || phrase);
    case 'ask': return ask(intent.target || phrase);
    default: return ask(phrase);
  }
}

async function ollamaGenerate(prompt) {
  const res = await fetch(`${cfg.ollamaUrl}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: cfg.ollamaModel, prompt, stream: false, options: { temperature: 0 } }),
  });
  if (!res.ok) throw new Error(`Ollama failed: ${res.status} ${await res.text()}`);
  const data = await res.json();
  return data.response || '';
}

function extractJson(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end < start) throw new Error('No JSON found');
  return text.slice(start, end + 1);
}

function extractNumberWord(text) {
  const direct = text.match(/\b\d+\b/);
  if (direct) return Number(direct[0]);
  const words = { first: 1, one: 1, second: 2, two: 2, third: 3, three: 3, fourth: 4, four: 4, fifth: 5, five: 5, sixth: 6, six: 6, seventh: 7, seven: 7, eighth: 8, eight: 8, ninth: 9, nine: 9, tenth: 10, ten: 10, eleventh: 11, eleven: 11, twelfth: 12, twelve: 12, thirteenth: 13, thirteen: 13, fourteenth: 14, fourteen: 14, fifteenth: 15, fifteen: 15 };
  for (const [word, value] of Object.entries(words)) {
    if (new RegExp(`\\b${word}\\b`).test(text)) return value;
  }
  return null;
}
function looksLikeRecordRef(value) {
  return /^\d+$/.test(String(value || '')) || /^[A-Za-z0-9]{8,}$/.test(String(value || ''));
}

function routeStartCommand(parts) {
  const first = parts[0];
  if (looksLikeRecordRef(first)) return startTask(first, parseFlags(parts.slice(1)));
  return smartCommand(`start ${parts.join(' ')}`);
}

function routeDoneCommand(parts) {
  const first = parts[0];
  if (looksLikeRecordRef(first)) return completeTask(first);
  return smartCommand(`complete ${parts.join(' ')}`);
}
async function answerAtlas(question) {
  requireConfig();
  const today = yyyyMmDd(new Date());
  const [taskDocs, sessionDocs, captureDocs, habitDocs, habitLogDocs] = await Promise.all([
    listDocs('tasks').catch(() => []),
    listDocs('focus_sessions').catch(() => []),
    listDocs('captures').catch(() => []),
    listDocs('habits').catch(() => []),
    listDocs('habit_logs', ['limit(500)']).catch(() => []),
  ]);

  const tasks = taskDocs.map(normalizeTask);
  const doneToday = tasks.filter((t) => t.status === 'done' && startsToday(t.completedAt, today));
  const todo = tasks.filter((t) => t.status === 'todo');
  const focusToday = sessionDocs
    .filter((s) => startsToday(s.startedAt, today))
    .reduce((sum, s) => sum + Number(s.actualMin || s.plannedMin || 0), 0);
  const capturesToday = captureDocs.filter((c) => startsToday(c.$createdAt || c.createdAt, today));
  const habitDone = habitLogDocs.filter((l) => l.date.startsWith(today) && ['completed', 'done'].includes(l.completionStatus || l.status));
  const active = readPomodoroState();
  const activeSummary = active ? {
    title: active.taskTitle,
    remaining: formatTime(Math.max(0, Math.ceil((new Date(active.endsAt).getTime() - Date.now()) / 1000))),
    done: isPomodoroDone(active),
  } : null;

  const lower = question.toLowerCase();
  if (/tasks? done|completed|how many.*done/.test(lower)) {
    return console.log(`${C.brightGreen}Atlas:${C.reset} You completed ${C.bold}${doneToday.length}${C.reset} task${doneToday.length === 1 ? '' : 's'} today.`);
  }
  if (/focus/.test(lower)) {
    return console.log(`${C.brightGreen}Atlas:${C.reset} You have logged ${C.bold}${focusToday}m${C.reset} of focus today.`);
  }
  if (/habit/.test(lower)) {
    return console.log(`${C.brightGreen}Atlas:${C.reset} You completed ${C.bold}${habitDone.length}/${habitDocs.length}${C.reset} habits today.`);
  }

  const context = {
    date: today,
    todoCount: todo.length,
    doneTodayCount: doneToday.length,
    focusTodayMin: focusToday,
    capturesTodayCount: capturesToday.length,
    habitsDoneToday: habitDone.length,
    habitsTotal: habitDocs.length,
    activePomodoro: activeSummary,
    nextTasks: visibleTasks(tasks).slice(0, 5).map((t, i) => ({ number: i + 1, title: t.title, priority: t.priority, minutes: durationFor(t) })),
  };

  const prompt = `You are AtlasOS speaking to Aman in a terminal. Be warm, brief, and useful. Answer the user's question using the data. If it is casual like "how are you", respond as Atlas and mention the current system state lightly.\n\nData: ${JSON.stringify(context)}\nQuestion: ${JSON.stringify(question)}\n\nAnswer in 1-4 short sentences. Do not invent data.`;
  const reply = await ollamaGenerate(prompt);
  console.log(`${C.brightGreen}Atlas:${C.reset} ${reply.trim()}`);
}
async function dailyUpdate() {
  requireConfig();
  const today = yyyyMmDd(new Date());
  const [allTasks, focusSessions, captures, habits, habitLogs, areas] = await Promise.all([
    listDocs('tasks'),
    listDocs('focus_sessions').catch(() => []),
    listDocs('captures').catch(() => []),
    listDocs('habits').catch(() => []),
    listDocs('habit_logs', ['limit(500)']).catch(() => []),
    lifeAreaMap(),
  ]);

  const tasks = allTasks.map(normalizeTask);
  const todo = visibleTasks(tasks);
  const doneToday = tasks.filter((t) => t.status === 'done' && startsToday(t.completedAt, today));
  const scheduledToday = tasks.filter((t) => t.status !== 'done' && startsToday(t.scheduledFor, today));
  const sessionsToday = focusSessions.filter((s) => startsToday(s.startedAt, today));
  const focusMin = sessionsToday.reduce((sum, s) => sum + Number(s.actualMin || s.plannedMin || 0), 0);
  const capturesToday = captures.filter((c) => startsToday(c.$createdAt || c.createdAt, today));
  const habitDone = new Set(habitLogs.filter((l) => l.date.startsWith(today) && ['completed', 'done'].includes(l.completionStatus || l.status)).map((l) => l.habitId));

  console.log(`${C.bold}${C.brightGreen}Atlas Today${C.reset} ${C.gray}${today}${C.reset}`);
  console.log(`${C.green}Focus:${C.reset} ${focusMin}m  ${C.green}Tasks done:${C.reset} ${doneToday.length}  ${C.green}Captures:${C.reset} ${capturesToday.length}  ${C.green}Habits:${C.reset} ${habitDone.size}/${habits.length}`);

  if (scheduledToday.length) {
    console.log(`\n${C.bold}Scheduled Today${C.reset}`);
    scheduledToday.slice(0, 5).forEach((t, i) => console.log(`${i + 1}. ${t.title} ${C.gray}${durationFor(t)}m${C.reset}`));
  }

  console.log(`\n${C.bold}Next Tasks${C.reset}`);
  if (!todo.length) console.log(`${C.green}No todo tasks.${C.reset}`);
  todo.slice(0, 5).forEach((t, i) => console.log(`${i + 1}. ${priorityDot(t.priority)} ${t.title} ${C.gray}${areas.get(t.lifeAreaId) || '-'} / ${durationFor(t)}m${C.reset}`));

  if (capturesToday.length) {
    console.log(`\n${C.bold}Recent Captures${C.reset}`);
    capturesToday.slice(0, 3).forEach((c) => console.log(`- ${String(c.summary || c.rawText || c.transcript || '').slice(0, 90)}`));
  }
}
async function listTasks() {
  requireConfig();
  const [allTasks, areas, tagsList] = await Promise.all([listDocs('tasks', ['limit(500)']), lifeAreaMap(), getTags()]);
  const tasks = visibleTasks(allTasks.map(normalizeTask));
  
  if (!tasks.length) return console.log(`${C.green}No todo tasks. Clear sky.${C.reset}`);

  // Loop menu so user can perform multiple actions
  while (true) {
    const selectedTask = await selectTask(tasks, areas);
    if (!selectedTask) break;

    if (selectedTask._create) {
      const newTask = await createTaskPrompt(areas, tagsList);
      if (newTask) {
        try {
          await request(`${cfg.endpoint}/databases/${cfg.databaseId}/collections/tasks/documents`, {
            method: 'POST',
            body: JSON.stringify({ documentId: 'unique()', data: newTask, permissions: [`read("user:${cfg.userId}")`, `update("user:${cfg.userId}")`, `delete("user:${cfg.userId}")`] }),
          });
          console.log(`${C.brightGreen}Task created successfully!${C.reset}`);
          // Refresh list
          const refreshed = await listDocs('tasks', ['limit(500)']);
          tasks.length = 0;
          tasks.push(...visibleTasks(refreshed.map(normalizeTask)));
        } catch(e) {
          console.error(`${C.red}Failed to create task:${C.reset} ${e.message}`);
        }
      }
      continue;
    }

    const action = await taskActionMenu(selectedTask);
    if (action === 'cancel') continue;
    
    if (action === 'start') {
      return startTask(selectedTask.id, {});
    }
    
    if (action === 'complete') {
      await completeTask(selectedTask.id);
      break; // Exit after completing
    }

    if (action === 'edit') {
      const updates = await editTaskPrompt(selectedTask, tagsList);
      if (updates) {
        try {
          await patchDoc('tasks', selectedTask.id, updates);
          console.log(`${C.brightGreen}Task updated successfully!${C.reset}`);
          // Refresh list
          const refreshed = await listDocs('tasks', ['limit(500)']);
          tasks.length = 0;
          tasks.push(...visibleTasks(refreshed.map(normalizeTask)));
        } catch(e) {
          console.error(`${C.red}Failed to update task:${C.reset} ${e.message}`);
        }
      }
      continue;
    }

    if (action === 'delete') {
      try {
        await deleteDoc('tasks', selectedTask.id);
        console.log(`${C.brightGreen}Task deleted successfully!${C.reset}`);
        // Refresh list
        const refreshed = await listDocs('tasks', ['limit(500)']);
        tasks.length = 0;
        tasks.push(...visibleTasks(refreshed.map(normalizeTask)));
      } catch(e) {
        console.error(`${C.red}Failed to delete task:${C.reset} ${e.message}`);
      }
      continue;
    }

    if (action === 'view') {
      const [allProjects, allGoals] = await Promise.all([listDocs('projects').catch(()=>[]), listDocs('goals').catch(()=>[])]);
      let lineage = `${areas.get(selectedTask.lifeAreaId) || '-'}`;
      
      const projId = selectedTask.projectId || (selectedTask.tagIds || []).find(t => t.startsWith('projectId:'))?.split(':')[1];
      const goalIdDirect = selectedTask.goalId || (selectedTask.tagIds || []).find(t => t.startsWith('goalId:'))?.split(':')[1];
      
      let projTitle = '';
      let goalTitle = '';
      
      if (projId) {
        const pr = allProjects.find(p => p.$id === projId);
        if (pr) {
          projTitle = pr.title;
          const gl = allGoals.find(g => g.$id === pr.goalId);
          if (gl) goalTitle = gl.title;
        }
      } else if (goalIdDirect) {
        const gl = allGoals.find(g => g.$id === goalIdDirect);
        if (gl) goalTitle = gl.title;
      }
      
      if (goalTitle) lineage += ` > ${goalTitle}`;
      if (projTitle) lineage += ` > ${projTitle}`;

      console.log(`\n${C.bold}${C.brightGreen}${selectedTask.title}${C.reset}`);
      console.log(`${C.gray}Context:${C.reset} ${lineage}`);
      console.log(`${C.gray}Priority:${C.reset} ${selectedTask.priority}  ${C.gray}Focus Logged:${C.reset} ${selectedTask.accumulatedFocusMin || 0}m  ${C.gray}Estimate:${C.reset} ${durationFor(selectedTask)}m`);
      if (selectedTask.notes) {
        console.log(`\n${selectedTask.notes.replace(/<!--ATLAS_EXTRAS:[\s\S]*?-->/g, '').trim()}\n`);
      } else {
        console.log('');
      }
    }
  }
}

async function startTask(taskId, flags) {
  requireConfig();
  if (!taskId) throw new Error('Usage: atlas start <number-or-taskId> [--complete] [--min 10]');
  const active = readPomodoroState();
  if (active && !isPomodoroDone(active)) {
    throw new Error('A Pomodoro is already running. Use: atlas status, atlas finish, or atlas cancel');
  }

  const task = await findTask(taskId);
  const areas = await lifeAreaMap();
  const mins = Number((flags && (flags.min || flags.minutes)) || durationFor(task));
  const seconds = Math.max(1, Math.round(mins * 60));
  const startedAt = new Date();
  let sessionStr = '';
  if (task.sessionCount && task.sessionDurationMin) {
    const completed = Math.floor((task.accumulatedFocusMin || 0) / task.sessionDurationMin);
    const currentSession = completed + 1;
    const totalSessions = task.sessionCount;
    sessionStr = ` [Session ${currentSession}/${totalSessions}]`;
  }

  const state = {
    type: 'focus',
    taskId: task.id,
    taskTitle: task.title,
    area: areas.get(task.lifeAreaId) || '-',
    priority: task.priority || '-',
    plannedMin: Math.max(1, Math.round(mins)),
    startedAt: startedAt.toISOString(),
    endsAt: new Date(startedAt.getTime() + seconds * 1000).toISOString(),
    completeOnFinish: Boolean(flags && flags.complete),
    sessionStr
  };
  writePomodoroState(state);

  // Spawn background daemon
  const { spawn } = await import('node:child_process');
  const daemonPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'daemon.js');
  const daemon = spawn('node', [daemonPath, ROOT], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true
  });
  daemon.unref();

  renderPomodoroSnapshot(state);
  console.log(`${C.green}Started.${C.reset} It keeps running in Atlas state. Use: atlas status | atlas watch | atlas finish | atlas cancel`);
}

async function pomodoroStatus() {
  const state = readPomodoroState();
  if (!state) return console.log(`\[90mNo active Pomodoro. Start one with: atlas 1\[0m`);
  if (!state) return console.log(`\ [90mNo active Pomodoro. Start one with: atlas 1\ [0m`);
  renderPomodoroSnapshot(state);
}

async function cancelPomodoro() {
  const state = readPomodoroState();
  if (!state) return console.log(`\x1b[90mNo active Pomodoro.\x1b[0m`);
  clearPomodoroState();
  console.log(`\x1b[33mCanceled:\x1b[0m ${state.taskTitle || 'Pomodoro'} (not saved)`);
}

async function pausePomodoro() {
  const state = readPomodoroState();
  if (!state) return console.log(`\x1b[90mNo active Pomodoro to pause.\x1b[0m`);
  if (state.paused) return console.log(`\x1b[33mPomodoro is already paused.\x1b[0m`);
  
  state.paused = true;
  state.remainingMs = Math.max(0, new Date(state.endsAt).getTime() - Date.now());
  writePomodoroState(state);
  console.log(`\x1b[33mPaused:\x1b[0m ${state.taskTitle || 'Pomodoro'} - ${formatTime(Math.ceil(state.remainingMs / 1000))} left`);
}

async function resumePomodoro() {
  const state = readPomodoroState();
  if (!state) return console.log(`\x1b[90mNo active Pomodoro to resume.\x1b[0m`);
  if (!state.paused) return console.log(`\x1b[32mPomodoro is already running.\x1b[0m`);
  
  const now = Date.now();
  const originalEndsAt = new Date(state.endsAt).getTime();
  const newEndsAt = now + state.remainingMs;
  const shiftMs = newEndsAt - originalEndsAt;
  
  state.startedAt = new Date(new Date(state.startedAt).getTime() + shiftMs).toISOString();
  state.endsAt = new Date(newEndsAt).toISOString();
  delete state.paused;
  delete state.remainingMs;
  
  writePomodoroState(state);
  console.log(`\x1b[32mResumed:\x1b[0m ${state.taskTitle || 'Pomodoro'}`);
}

async function finishPomodoro(flags = {}) {
  requireConfig();
  const state = readPomodoroState();
  if (!state) throw new Error('No active Pomodoro. Start one with: atlas 1');
  if (state.type === 'break') {
    clearPomodoroState();
    return console.log(`\[32mBreak finished.\[0m`);
  }
  await savePomodoroState(state, { complete: Boolean(flags.complete || state.completeOnFinish), early: true });
  console.log(`\[32mFinished and saved:\[0m ${state.taskTitle}`);
}

async function startBreak(input) {
  const active = readPomodoroState();
  if (active && !isPomodoroDone(active)) throw new Error('A Pomodoro is already running. Use: atlas status, atlas finish, or atlas cancel');
  const mins = Number(input || 5);
  const seconds = Math.max(1, Math.round(mins * 60));
  const startedAt = new Date();
  const state = {
    type: 'break',
    taskTitle: 'Break',
    area: 'Recovery',
    priority: 'low',
    plannedMin: Math.max(1, Math.round(mins)),
    startedAt: startedAt.toISOString(),
    endsAt: new Date(startedAt.getTime() + seconds * 1000).toISOString(),
  };
  writePomodoroState(state);
  
  // Spawn background daemon for the break
  const { spawn } = await import('node:child_process');
  const daemonPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'daemon.js');
  const daemon = spawn('node', [daemonPath, ROOT], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true
  });
  daemon.unref();

  await countdownState(state);
  clearPomodoroState();
  console.log(`\x1b[32mBreak complete.\x1b[0m`);
}

async function repeatPomodoro(flags = {}) {
  const last = readLastPomodoro();
  if (!last?.taskId) throw new Error('No previous Pomodoro to repeat yet.');
  return startTask(last.taskId, flags);
}
async function completeTask(taskId, announce = true) {
  requireConfig();
  if (!taskId) throw new Error('Usage: atlas complete <number-or-taskId>');
  const task = await findTask(taskId);
  await patchDoc('tasks', task.id, { status: 'done', completedAt: new Date().toISOString() });
  if (announce) console.log(`${C.green}Done:${C.reset} ${task.title}`);
}



async function listHabits() {
  requireConfig();
  let today = yyyyMmDd(new Date());

  while (true) {
    today = yyyyMmDd(new Date());
    const habits = await listDocs('habits');
    
    // Fetch all habit logs by using pagination to get beyond the 25 limit
    let allLogs = [];
    let offset = 0;
    const limit = 100;
    
    while (true) {
      const limitQ = encodeURIComponent(JSON.stringify({method:"limit",values:[limit]}));
      const offsetQ = encodeURIComponent(JSON.stringify({method:"offset",values:[offset]}));
      const logsUrl = `${cfg.endpoint}/databases/${cfg.databaseId}/collections/habit_logs/documents?queries[]=${limitQ}&queries[]=${offsetQ}`;
      const logsJson = await request(logsUrl);
      const batch = logsJson.documents || [];
      allLogs = allLogs.concat(batch);
      
      if (batch.length < limit) break;
      offset += limit;
    }
    
    const logs = allLogs.filter((l) => l.date.startsWith(today));
    
    // For each habit, get the latest log for today to determine current status
    const latestLogForHabit = new Map();
    for (const log of logs) {
      const existing = latestLogForHabit.get(log.habitId);
      const logTime = new Date(log.$updatedAt || log.$createdAt || 0);
      const existingTime = existing ? new Date(existing.$updatedAt || existing.$createdAt || 0) : 0;
      if (!existing || logTime > existingTime) {
        latestLogForHabit.set(log.habitId, log);
      }
    }
    
    const todayDone = new Set();
    const todayMissed = new Set();
    for (const [habitId, log] of latestLogForHabit) {
      if (['completed', 'done'].includes(log.completionStatus || log.status)) todayDone.add(habitId);
      else if (log.completionStatus === 'missed') todayMissed.add(habitId);
    }

    const rows = habits.map((h, index) => {
      const isDone = todayDone.has(h.$id);
      const isMissed = todayMissed.has(h.$id);
      let doneText = '—';
      let rowColor = C.gray;
      if (isDone) { doneText = 'yes'; rowColor = C.green; }
      else if (isMissed) { doneText = 'missed'; rowColor = C.red; }
      return {
        num: index + 1,
        id: shortId(h.$id),
        fullId: h.$id,
        $id: h.$id,
        done: doneText,
        freq: h.frequency || '-',
        streak: streakFor(h.$id, allLogs),
        habit: h.habitName || h.name || h.title || h.$id,
      };
    });

    const selectedHabit = await habitMenu(rows);
    if (!selectedHabit) break;

    if (selectedHabit._create) {
      const payload = await createHabitPrompt();
      if (payload) {
        try {
          await createDoc('habits', payload);
          console.log(`${C.brightGreen}Habit created successfully!${C.reset}`);
        } catch(e) {
          console.error(`${C.red}Failed to create habit:${C.reset} ${e.message}`);
        }
      }
      continue;
    }

    const action = await habitActionMenu(selectedHabit);
    if (action === 'cancel') continue;

    if (action === 'delete') {
      try {
        await deleteDoc('habits', selectedHabit.$id);
        console.log(`${C.brightGreen}Habit deleted successfully!${C.reset}`);
      } catch(e) {
        console.error(`${C.red}Failed to delete habit:${C.reset} ${e.message}`);
      }
      continue;
    }

    if (action === 'completed' || action === 'missed') {
      await logHabit(selectedHabit.$id, action);
      console.log(`${C.brightGreen}Habit marked ${action}!${C.reset}`);
      continue;
    }
  }
}

async function logHabit(habitId, status = 'completed') {
  requireConfig();
  if (!habitId) throw new Error('Usage: atlas habit log <habitId> [completed|missed]');
  const habitItems = (await listDocs('habits')).map((h) => ({ ...h, id: h.$id }));
  const habit = /^\d+$/.test(String(habitId)) ? habitItems[Number(habitId) - 1] : resolveById(habitItems, habitId);
  if (!habit) throw new Error(`No habit #${habitId}. Run: atlas habits`);
  const today = yyyyMmDd(new Date());
  const logs = await listDocs('habit_logs', ['limit(500)']);
  
  const existing = logs.filter((log) => log.habitId === habit.id && log.date.startsWith(today)).slice(0, 1);
  
  const dbStatus = status === 'missed' ? 'missed' : 'completed';
  if (existing[0]) {
    await patchDoc('habit_logs', existing[0].$id, { completionStatus: dbStatus });
  } else {
    await createDoc('habit_logs', { habitId: habit.id, date: new Date().toISOString(), completionStatus: dbStatus });
  }
  const label = status === 'missed' ? 'missed' : 'logged';
  console.log(`${status === 'missed' ? C.red : C.green}Habit ${label}:${C.reset} ${habit.habitName || habit.name || habit.id}`);
}

async function ask(prompt) {
  if (!prompt) throw new Error('Usage: atlas ask "prompt"');
  requireConfig();
  const dbTools = buildDatabaseTools(cfg, request);
  const tools = [...obsidianTools, ...dbTools];
  const finalAnswer = await runAgent(prompt, cfg.ollamaUrl, cfg.ollamaModel, tools);
  const formattedAnswer = finalAnswer.trim().split('\n').map(line => `  ${line}`).join('\n');
  console.log(`\n${formattedAnswer}\n`);
}

async function findTask(id) {
  const tasks = visibleTasks((await listDocs('tasks')).map(normalizeTask));
  return resolveTask(tasks, id);
}

function visibleTasks(tasks) {
  return tasks
    .filter((t) => t.status === 'todo')
    .slice(0, TASK_LIST_LIMIT);
}
function resolveTask(tasks, input) {
  if (/^\d+$/.test(String(input))) {
    const index = Number(input) - 1;
    if (tasks[index]) return tasks[index];
    throw new Error(`No task #${input}. Run: atlas tasks`);
  }
  return resolveById(tasks, input);
}
function normalizeTask(d) {
  let notes = d.notes || '';
  let extras = {};
  const m = notes.match(/<!--ATLAS_EXTRAS:([\s\S]*?)-->/);
  if (m) {
    try { extras = JSON.parse(m[1].trim()); } catch {}
    notes = notes.replace(m[0], '').trim();
  }
  const tagIds = Array.isArray(d.tagIds) ? d.tagIds : [];
  const lifeAreaTag = tagIds.find((t) => t.startsWith('lifeAreaId:'));
  return {
    ...d,
    ...extras,
    id: d.$id || d.id,
    notes,
    lifeAreaId: d.lifeAreaId || lifeAreaTag?.split(':')[1],
  };
}

async function updateTaskExtras(task, extraUpdates) {
  const extras = {};
  for (const key of ['estimateMin', 'defaultFocusMin', 'sessionCount', 'sessionDurationMin', 'accumulatedFocusMin', 'dependsOn']) {
    if (task[key] !== undefined) extras[key] = task[key];
  }
  Object.assign(extras, extraUpdates);
  const cleanNotes = (task.notes || '').replace(/<!--ATLAS_EXTRAS:[\s\S]*?-->/g, '').trim();
  const notes = `${cleanNotes}${cleanNotes ? '\n\n' : ''}<!--ATLAS_EXTRAS:${JSON.stringify(extras)}-->`;
  await patchDoc('tasks', task.id, { notes });
}

async function lifeAreaMap() {
  const docs = await listDocs('life_areas', ['limit(100)']).catch(() => []);
  return new Map(docs.map((d) => [d.$id, d.name]));
}

function durationFor(task) {
  return Number(task.sessionDurationMin || task.defaultFocusMin || task.estimateMin || 25);
}

function toAppwriteQuery(shorthand) {
  const m = shorthand.match(/^(\w+)\((.+)?\)$/);
  if (!m) return shorthand;
  const method = m[1];
  const args = m[2] ? m[2].trim() : '';
  let values = [];
  if (args) {
    try { values = JSON.parse(`[${args}]`); } catch { values = [args]; }
  }
  const columnMethods = ['equal','notEqual','lessThan','lessThanEqual','greaterThan','greaterThanEqual','search','orderAsc','orderDesc','startsWith','endsWith','contains','between','select','isNull','isNotNull'];
  if (columnMethods.includes(method) && values.length > 0) {
    return JSON.stringify({ method, column: values[0], values: values.slice(1) });
  }
  return JSON.stringify({ method, values });
}

async function listDocs(collection, queries = []) {
  let url = `${cfg.endpoint}/databases/${cfg.databaseId}/collections/${collection}/documents`;
  if (queries.length > 0) {
    const queryParams = queries.map(q => {
      const m = q.match(/^(\w+)\((.*)\)$/);
      if (m) {
        const [, method, args] = m;
        const values = args.split(',').map(a => {
          a = a.trim();
          if (/^\d+$/.test(a)) return parseInt(a, 10);
          if (a.startsWith('"') && a.endsWith('"')) return a.slice(1, -1);
          if (a.startsWith("'") && a.endsWith("'")) return a.slice(1, -1);
          return a;
        });
        return `queries[]=${encodeURIComponent(JSON.stringify({ method, values }))}`;
      }
      return `queries[]=${encodeURIComponent(q)}`;
    }).join('&');
    url += '?' + queryParams;
  }
  const json = await request(url);
  return json.documents || [];
}

async function createDoc(collection, data) {
  const url = `${cfg.endpoint}/databases/${cfg.databaseId}/collections/${collection}/documents`;
  const permissions = cfg.userId ? [
    `read("user:${cfg.userId}")`,
    `update("user:${cfg.userId}")`,
    `delete("user:${cfg.userId}")`
  ] : undefined;
  const payload = compact({ documentId: 'unique()', data: compact(data), permissions });
  const result = await request(url, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return result;
}

async function patchDoc(collection, id, data) {
  const result = await request(`${cfg.endpoint}/databases/${cfg.databaseId}/collections/${collection}/documents/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ data: compact(data) }),
  });
  return result;
}

async function deleteDoc(collection, id) {
  const result = await request(`${cfg.endpoint}/databases/${cfg.databaseId}/collections/${collection}/documents/${id}`, {
    method: 'DELETE',
  });
  return result;
}

function userPermissions() {
  if (!cfg.userId) return undefined;
  return [`read("user:${cfg.userId}")`, `update("user:${cfg.userId}")`, `delete("user:${cfg.userId}")`];
}
function readPomodoroState() {
  return readJsonFile(POMO_STATE_FILE);
}

function writePomodoroState(state) {
  fs.writeFileSync(POMO_STATE_FILE, JSON.stringify(state, null, 2));
}

function clearPomodoroState() {
  if (fs.existsSync(POMO_STATE_FILE)) fs.unlinkSync(POMO_STATE_FILE);
}

function readLastPomodoro() {
  return readJsonFile(path.join(ROOT, '.atlas-last-pomodoro.json'));
}

function writeLastPomodoro(state) {
  fs.writeFileSync(path.join(ROOT, '.atlas-last-pomodoro.json'), JSON.stringify(state, null, 2));
}

function readJsonFile(file) {
  try {
    if (!fs.existsSync(file)) return null;
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function isPomodoroDone(state) {
  if (state.paused) return state.remainingMs <= 0;
  return Date.now() >= new Date(state.endsAt).getTime();
}

function elapsedPomodoroMinutes(state) {
  const started = new Date(state.startedAt).getTime();
  let ended = Math.min(Date.now(), new Date(state.endsAt).getTime());
  if (state.paused) {
    const total = new Date(state.endsAt).getTime() - started;
    ended = started + (total - state.remainingMs);
  }
  return Math.max(1, Math.round((ended - started) / 60000));
}

async function savePomodoroState(state, options = {}) {
  const actualMin = options.early && !isPomodoroDone(state) ? elapsedPomodoroMinutes(state) : state.plannedMin;
  await createDoc('focus_sessions', {
    taskId: state.taskId,
    startedAt: state.startedAt,
    endedAt: new Date().toISOString(),
    plannedMin: state.plannedMin,
    actualMin,
  });

  const task = (await listDocs('tasks')).map(normalizeTask).find((t) => t.id === state.taskId);
  if (task) {
    const accumulated = Number(task.accumulatedFocusMin || 0) + actualMin;
    await updateTaskExtras(task, { accumulatedFocusMin: accumulated });
    if (options.complete) await completeTask(task.id, false);
  }

  writeLastPomodoro({ ...state, actualMin, finishedAt: new Date().toISOString() });
  clearPomodoroState();
}

function renderPomodoroSnapshot(state) {
  const now = Date.now();
  let end = new Date(state.endsAt).getTime();
  const start = new Date(state.startedAt).getTime();
  const total = Math.max(1, Math.round((end - start) / 1000));
  
  let left = Math.max(0, Math.ceil((end - now) / 1000));
  if (state.paused) {
    left = Math.ceil(state.remainingMs / 1000);
  }
  
  const elapsed = total - left;
  const width = 36;
  const filled = Math.round((elapsed / total) * width);
  const bar = `${'█'.repeat(filled)}${'░'.repeat(width - filled)}`;
  
  let label = state.type === 'break' ? 'BREAK' : left === 0 ? 'READY TO SAVE' : 'FOCUS';
  if (state.paused) label = 'PAUSED';
  
  const labelColor = state.paused ? C.yellow : C.brightGreen;
  const barColor = state.paused ? C.yellow : C.brightGreen;
  
  const sessionStr = state.sessionStr ? `${C.dim}${state.sessionStr}${C.reset}` : '';
  console.log(`${C.bold}${labelColor}${label}${C.reset} ${state.taskTitle || 'Pomodoro'} ${sessionStr}`);
  console.log(`${barColor}${bar}${C.reset} ${Math.round((elapsed / total) * 100)}%`);
  console.log(`${C.gray}Remaining:${C.reset} ${formatTime(left)}  ${C.gray}Elapsed:${C.reset} ${formatTime(elapsed)}  ${C.gray}End:${C.reset} ${formatClock(state.paused ? end + state.remainingMs : end)}`);
  console.log(`${C.gray}Use:${C.reset} atlas pause  |  atlas resume  |  atlas finish  |  atlas cancel  |  atlas status`);
}
async function request(url, init = {}) {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'X-Appwrite-Project': cfg.projectId,
      'X-Appwrite-Key': cfg.apiKey,
      ...(init.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res.json();
}

async function countdownState(state) {
  const end = new Date(state.endsAt).getTime();
  const start = new Date(state.startedAt).getTime();
  const total = Math.max(1, Math.round((end - start) / 1000));
  const width = Math.min(44, Math.max(28, (process.stdout.columns || 80) - 28));
  const lines = 9;
  let first = true;

  while (true) {
    const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    const elapsed = total - left;
    const pct = Math.min(1, elapsed / total);
    const filled = Math.round(pct * width);
    const bar = `${'█'.repeat(filled)}${'░'.repeat(width - filled)}`;
    const percent = Math.round(pct * 100).toString().padStart(3, ' ');
    const title = truncate(state.taskTitle || 'Pomodoro', Math.min(58, process.stdout.columns || 80));
    const activeLabel = state.type === 'break' ? 'BREAK' : 'FOCUS';
    const activeText = state.type === 'break' ? 'Step away. Breathe. Let your brain cool down.' : 'Stay with one thing. Finish saves to Atlas.';
    const doneText = state.type === 'break' ? 'Break finished.' : 'Time is up. Run atlas finish to save.';
    const status = left <= 0 ? `${C.green}COMPLETE${C.reset}` : `${C.brightGreen}${activeLabel}${C.reset}`;

    if (!first) process.stdout.write(`\x1b[${lines}A`);
    first = false;

    writeTimerLine(`${C.gray}+${'-'.repeat(width + 25)}+${C.reset}`);
    writeTimerLine(`${C.gray}|${C.reset} ${status} ${C.bold}${title}${C.reset}${' '.repeat(Math.max(0, width + 16 - stripAnsi(status).length - title.length))}${C.gray}|${C.reset}`);
    writeTimerLine(`${C.gray}|${C.reset} Area ${C.bold}${padPlain(state.area || '-', 14)}${C.reset} Priority ${priorityDot(state.priority)}  Plan ${C.bold}${state.plannedMin}m${C.reset}${' '.repeat(Math.max(0, width - 22))}${C.gray}|${C.reset}`);
    writeTimerLine(`${C.gray}|${C.reset} ${C.brightGreen}${bar}${C.reset} ${percent}% ${C.gray}|${C.reset}`);
    writeTimerLine(`${C.gray}|${C.reset} Remaining ${C.bold}${formatTime(left)}${C.reset}   Elapsed ${formatTime(elapsed)}   End ${formatClock(end)}${' '.repeat(Math.max(0, width - 24))}${C.gray}|${C.reset}`);
    writeTimerLine(`${C.gray}|${C.reset} ${left > 0 ? activeText : doneText}${' '.repeat(Math.max(0, width - 26))}${C.gray}|${C.reset}`);
    writeTimerLine(`${C.gray}+${'-'.repeat(width + 25)}+${C.reset}`);
    writeTimerLine('');
    writeTimerLine('');

    if (left <= 0) break;
    await sleep(1000);
  }
}
async function countdown(minutes, meta = {}) {
  const total = Math.max(1, Math.round(minutes * 60));
  const width = Math.min(44, Math.max(28, (process.stdout.columns || 80) - 28));
  const end = Date.now() + total * 1000;
  const lines = 9;
  let first = true;

  while (true) {
    const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    const elapsed = total - left;
    const pct = elapsed / total;
    const filled = Math.round(pct * width);
    const bar = `${'█'.repeat(filled)}${'░'.repeat(width - filled)}`;
    const percent = Math.round(pct * 100).toString().padStart(3, ' ');
    const title = truncate(meta.title || 'Focus Session', Math.min(58, process.stdout.columns || 80));
    const activeLabel = meta.mode === 'break' ? 'BREAK' : 'FOCUS';
    const doneText = meta.mode === 'break' ? 'Break finished.' : 'Session finished. Saving to Atlas...';
    const activeText = meta.mode === 'break' ? 'Step away. Breathe. Let your brain cool down.' : 'Stay with one thing. Ctrl+C to stop without saving.';
    const status = left <= 0 ? `${C.green}COMPLETE${C.reset}` : `${C.brightGreen}${activeLabel}${C.reset}`;

    if (!first) process.stdout.write(`\x1b[${lines}A`);
    first = false;

    writeTimerLine(`${C.gray}+${'-'.repeat(width + 25)}+${C.reset}`);
    writeTimerLine(`${C.gray}|${C.reset} ${status} ${C.bold}${title}${C.reset}${' '.repeat(Math.max(0, width + 16 - stripAnsi(status).length - title.length))}${C.gray}|${C.reset}`);
    writeTimerLine(`${C.gray}|${C.reset} Area ${C.bold}${padPlain(meta.area || '-', 14)}${C.reset} Priority ${priorityDot(meta.priority)}  Plan ${C.bold}${minutes}m${C.reset}${' '.repeat(Math.max(0, width - 22))}${C.gray}|${C.reset}`);
    writeTimerLine(`${C.gray}|${C.reset} ${C.brightGreen}${bar}${C.reset} ${percent}% ${C.gray}|${C.reset}`);
    writeTimerLine(`${C.gray}|${C.reset} Remaining ${C.bold}${formatTime(left)}${C.reset}   Elapsed ${formatTime(elapsed)}   End ${formatClock(end)}${' '.repeat(Math.max(0, width - 24))}${C.gray}|${C.reset}`);
    writeTimerLine(`${C.gray}|${C.reset} ${left > 0 ? activeText : doneText}${' '.repeat(Math.max(0, width - 26))}${C.gray}|${C.reset}`);
    writeTimerLine(`${C.gray}+${'-'.repeat(width + 25)}+${C.reset}`);
    writeTimerLine('');
    writeTimerLine('');

    if (left <= 0) break;
    await sleep(1000);
  }
}

function writeTimerLine(text) {
  process.stdout.write(`\x1b[2K${text}\n`);
}


function truncate(value, width) {
  const text = String(value || '');
  return text.length > width ? `${text.slice(0, width - 1)}~` : text;
}

function padPlain(value, width) {
  const text = truncate(value, width);
  return text.padEnd(width, ' ');
}

function stripAnsi(value) {
  return String(value).replace(/\x1b\[[0-9;]*m/g, '');
}
function printTable(rows, cols, colorFor = () => '') {
  const header = cols.map(([, label, width]) => pad(label, width)).join(' ');
  console.log(`${C.gray}${header}${C.reset}`);
  for (const row of rows) {
    const color = colorFor(row);
    const line = cols.map(([key,, width]) => pad(String(row[key] ?? ''), width)).join(' ');
    console.log(`${color}${line}${C.reset}`);
  }
}

function priorityDot(priority) {
  if (priority === 'high') return `${C.red}high${C.reset}`;
  if (priority === 'medium') return `${C.yellow}medium${C.reset}`;
  return `${C.green}low${C.reset}`;
}

function colorTaskRow(row) {
  if (row.priority === 'high') return C.red;
  if (row.priority === 'medium') return C.yellow;
  return C.green;
}

function resolveById(items, id) {
  const exact = items.find((x) => x.id === id || x.$id === id);
  if (exact) return exact;
  const matches = items.filter((x) => (x.id || x.$id || '').startsWith(id));
  if (matches.length === 1) return matches[0];
  if (matches.length > 1) throw new Error(`Short ID "${id}" matches multiple records. Use the full ID.`);
  throw new Error(`No record found for "${id}".`);
}

function streakFor(habitId, logs) {
  const doneDays = new Set(logs.filter((l) => l.habitId === habitId && ['completed', 'done'].includes(l.completionStatus || l.status)).map((l) => l.date.slice(0, 10)));
  let count = 0;
  const d = new Date();
  while (doneDays.has(yyyyMmDd(d))) {
    count++;
    d.setDate(d.getDate() - 1);
  }
  return `${count}d`;
}

function parseFlags(rest) {
  const flags = {};
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i];
    if (!arg.startsWith('--')) continue;
    const key = arg.slice(2);
    const next = rest[i + 1];
    if (next && !next.startsWith('--')) {
      flags[key] = next;
      i++;
    } else {
      flags[key] = true;
    }
  }
  return flags;
}

function loadEnv(file) {
  if (!fs.existsSync(file)) return;
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
    const [key, ...valueParts] = trimmed.split('=');
    if (!process.env[key]) process.env[key] = valueParts.join('=').trim();
  }
}

function env(key, fallback) {
  const value = process.env[key] || fallback;
  return value;
}

function requireConfig() {
  for (const key of ['endpoint', 'projectId', 'databaseId', 'apiKey']) {
    if (!cfg[key]) throw new Error(`Missing ${key}. Check artifacts/atlas-cli/.env`);
  }
}

function compact(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
}

function pad(value, width) {
  const text = value.length > width ? `${value.slice(0, width - 1)}~` : value;
  return text.padEnd(width, ' ');
}


function startsToday(value, today) {
  return typeof value === 'string' && value.startsWith(today);
}

function yyyyMmDd(date) {
  return date.toISOString().slice(0, 10);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function help() {
  console.log(`${C.bold}${C.brightGreen}Atlas CLI${C.reset}

${C.bold}Think of this as your Atlas remote control from terminal.${C.reset}

${C.bold}Smart V2${C.reset}
  atlas do "start the second task"
    Understands simple language and runs the right Atlas command.

  atlas start the second task
    Unknown phrases also route through smart mode.

  atlas how many tasks done today
    Ask Atlas questions about your day/data.

  atlas how are you
    Casual chat, grounded in your Atlas state.

${C.bold}Daily view${C.reset}
  atlas
    Opens today's command center: focus minutes, habits, scheduled tasks, next tasks.

${C.bold}Tasks${C.reset}
  atlas tasks
    Shows your top 15 todo tasks with numbers. Short alias: atlas t

  atlas 2
    Starts a Pomodoro for task #2 from the visible task list.

  atlas done 2
    Marks task #2 as done in Atlas.

${C.bold}Pomodoro${C.reset}
  atlas status
    Shows the active Pomodoro and how much time is left.

  atlas watch
    Shows the live Pomodoro screen for the active session.

  atlas finish
    Ends the active Pomodoro now and saves the focus session to Atlas.

  atlas cancel
    Stops the active Pomodoro without saving it.

  atlas break 5
    Starts a 5 minute break timer.

  atlas repeat
    Starts the same task as your last Pomodoro again.

${C.bold}Capture${C.reset}
  atlas capture "idea"
    Sends a quick thought to your Atlas inbox. Short alias: atlas c "idea"

${C.bold}Habits${C.reset}
  atlas habits
    Shows today's habit checklist.

  atlas habit log 2 [completed|missed]
    Marks habit #2 as done (default) or missed for today.
    Short: atlas habit miss 2  (marks as missed)

${C.bold}Local AI${C.reset}
  atlas ask "what should I focus on?"
    Asks your local Qwen 2.5 3B model through Ollama.

${C.gray}Fast flow: atlas  ->  atlas tasks  ->  atlas 2  ->  atlas watch  ->  atlas finish${C.reset}
`);
}











































