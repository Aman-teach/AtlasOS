import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';
import { C } from './utils.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pomodoroFile = path.join(ROOT, '.atlas-pomodoro.json');
const calendarFile = path.join(ROOT, '..', '.atlas-calendar-cache.json');

// ─── Helpers ──────────────────────────────────────────────────────────────────

function stripAnsi(str) {
  return String(str).replace(/\x1b\[[0-9;]*m/g, '');
}

function visLen(str) {
  return stripAnsi(str).length;
}

// Pad a string (that may contain ANSI codes) to a visible width
function padR(str, width) {
  const pad = width - visLen(str);
  return pad > 0 ? str + ' '.repeat(pad) : str;
}

function trunc(str, maxLen) {
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen - 1) + '…';
}

// Write a line and clear to end-of-line (prevents ghosting)
function wl(text = '') {
  process.stdout.write(text + '\x1B[K\n');
}

function format12Hour(date) {
  let h = date.getHours();
  const m = String(date.getMinutes()).padStart(2, '0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m} ${ampm}`;
}

function parseTime(isoString) {
  if (!isoString) return null;
  return new Date(isoString).getTime();
}

// ─── ASCII Clock ──────────────────────────────────────────────────────────────

const DIGITS = {
  '0': ['███','█ █','█ █','█ █','███'],
  '1': [' █ ',' █ ',' █ ',' █ ',' █ '],
  '2': ['███','  █','███','█  ','███'],
  '3': ['███','  █','███','  █','███'],
  '4': ['█ █','█ █','███','  █','  █'],
  '5': ['███','█  ','███','  █','███'],
  '6': ['███','█  ','███','█ █','███'],
  '7': ['███','  █','  █','  █','  █'],
  '8': ['███','█ █','███','█ █','███'],
  '9': ['███','█ █','███','  █','███'],
  ':': [' ',' ','·',' ','·'],
  ' ': ['   ','   ','   ','   ','   '],
  'A': ['███','█ █','███','█ █','█ █'],
  'P': ['███','█ █','███','█  ','█  '],
  'M': ['█ █','███','█ █','█ █','█ █'],
};

function renderClock(timeStr) {
  const rows = ['','','','',''];
  for (const ch of timeStr.toUpperCase()) {
    const d = DIGITS[ch] || DIGITS[' '];
    for (let i = 0; i < 5; i++) {
      rows[i] += d[i].replace(/[█·]/g, m => m === '█' ? '█' : '·') + ' ';
    }
  }
  return rows.map(r => `   ${C.cyan}${r}${C.reset}`);
}

// ─── Mascot ───────────────────────────────────────────────────────────────────

let frameCounter = 0;

function renderMascot(state, frame) {
  // Colors swapped per state — same structure as shell.js banner
  let bright, dim, visor;

  if (state === 'focus') {
    bright = '\x1b[91m'; // brightRed
    dim    = '\x1b[31m'; // red
    visor  = '\x1b[90m'; // gray
  } else if (state === 'paused') {
    bright = '\x1b[93m'; // brightYellow
    dim    = '\x1b[33m'; // yellow
    visor  = '\x1b[90m'; // gray
  } else if (state === 'break') {
    bright = '\x1b[94m'; // brightBlue
    dim    = '\x1b[34m'; // blue
    visor  = '\x1b[90m'; // gray
  } else {
    bright = '\x1b[92m'; // brightGreen
    dim    = '\x1b[32m'; // green
    visor  = '\x1b[90m'; // gray
  }
  const R = '\x1b[0m';

  // Eye row changes per state/frame
  let eyeRow;
  if (state === 'break' || state === 'paused') {
    // Sleeping/Paused: dashes instead of bright blocks
    eyeRow = `${visor}██\x1b[30m──\x1b[0m${visor}██\x1b[30m──\x1b[0m${visor}██${R}`;
  } else if (state === 'idle' && frame % 5 === 4) {
    // Blink: all visor
    eyeRow = `${visor}██████████${R}`;
  } else {
    // Normal eyes — exactly from shell.js line 5 (index 5)
    eyeRow = `${visor}██${bright}██${visor}██${bright}██${visor}██${R}`;
  }

  // Extra decoration rows for each state
  let topDeco = '                  '; // 18 chars, above antenna

  if (state === 'break') {
    const z = ['z  ', ' Z ', '  z'][frame % 3];
    topDeco = `        \x1b[36m${z}${R}       `; // 18 chars
  }
  
  if (state === 'paused') {
    topDeco = `        \x1b[33m| |\x1b[0m       `; // 18 chars
  }

  if (state === 'focus') {
    // Pulsing sparks above head — always exactly 18 visible chars
    topDeco = frame % 2 === 0
      ? `    \x1b[33m*\x1b[0m       \x1b[33m*\x1b[0m    `
      : `      \x1b[33m*\x1b[0m   \x1b[33m*\x1b[0m      `;
  }

  // Feet — stomp animation for focus only
  const feetRow = state === 'focus' && frame % 2 === 0
    ? `   ${dim}██${R}   ${dim}██${R}   ${dim}██${R}   ` // spread
    : `    ${dim}██${R}  ${dim}██${R}  ${dim}██${R}    `;  // together

  return [
    topDeco,
    `        ${bright}██${R}        `,
    `        ${dim}██${R}        `,
    `      ${bright}██████${R}      `,
    `  ${bright}██████████████${R}  `,
    `${dim}██${bright}██${visor}██████████${bright}██${dim}██${R}`,
    `${dim}██${bright}██${eyeRow}${bright}██${dim}██${R}`,
    `${dim}██${bright}██${visor}██████████${bright}██${dim}██${R}`,
    `  ${bright}██████████████${R}  `,
    feetRow,
  ];
}

// ─── Monitor ──────────────────────────────────────────────────────────────────

export function startMonitor() {
  process.stdout.write('\x1B[?25l');   // hide cursor
  process.stdout.write('\x1B[2J\x1B[H'); // initial clear

  if (process.stdin.setRawMode) process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (key) => {
    if (key === 'q' || key === '\u0003') {
      process.stdout.write('\x1B[?25h\x1B[2J\x1B[H');
      process.exit();
    }
  });

  setInterval(draw, 1000);
  draw();

  function draw() {
    process.stdout.write('\x1B[H'); // cursor home
    frameCounter++;

    const now     = new Date();
    const cols    = process.stdout.columns || 100;
    const timeStr = format12Hour(now);
    const dayStr  = now.toLocaleDateString('en-US', { weekday: 'long' });
    const dateStr = now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

    // ── Read pomodoro state ──────────────────────────────────────────
    let pomState = 'idle', sessionRemaining = 0, sessionDuration = 0;
    let sessionType = '', sessionTitle = '', hasSession = false;

    if (fs.existsSync(pomodoroFile)) {
      try {
        const p = JSON.parse(fs.readFileSync(pomodoroFile, 'utf8'));
        const endsAt = new Date(p.endsAt).getTime();
        sessionDuration  = p.plannedMin * 60 * 1000;
        sessionRemaining = Math.max(0, endsAt - now.getTime());
        if (sessionRemaining > 0 || p.paused) {
          hasSession    = true;
          sessionType   = p.type;
          sessionTitle  = trunc(p.taskTitle || 'Session', cols - 22);
          pomState      = p.type === 'break' ? 'break' : 'focus';
          if (p.paused) {
            pomState = 'paused';
            sessionRemaining = Math.max(0, p.remainingMs || 0);
          }
        }
      } catch (_) {}
    }

    // ── Layout: clock lines (5 rows) + mascot lines (10 rows) side by side ──
    const clockLines  = renderClock(timeStr);   // 5 lines
    const mascotLines = renderMascot(pomState, frameCounter); // 10 lines

    const CLOCK_W = 36; // visible width reserved for clock column
    const BLANK14 = ' '.repeat(14);

    // Build laptop column (14 visible chars per row, aligned with mascot rows 4-8)
    // Only shown in focus or paused state
    const laptopCol = Array(10).fill(BLANK14);
    if (pomState === 'focus' || pomState === 'paused') {
      const cur = frameCounter % 2 === 0 ? '█' : ' ';
      const gy = '\x1b[90m', wh = '\x1b[37m', R2 = '\x1b[0m';
      laptopCol[3] = `${gy}+────────────+${R2}`;             // 14 chars
      laptopCol[4] = `${gy}|${wh} > atlas ${cur}  ${gy}|${R2}`; // 14 chars
      laptopCol[5] = `${gy}|${wh}            ${gy}|${R2}`;      // 14 chars
      laptopCol[6] = `${gy}|${wh}            ${gy}|${R2}`;      // 14 chars
      laptopCol[7] = `${gy}+────────────+${R2}`;             // 14 chars
      laptopCol[8] = `${gy}══════════════${R2}`;             // 14 chars (keyboard base)
    }

    const combined = [];
    for (let i = 0; i < mascotLines.length; i++) {
      const left   = i < 5 ? padR(clockLines[i], CLOCK_W) : ' '.repeat(CLOCK_W);
      const middle = `  ${mascotLines[i] || ''}`;
      const right  = `    ${laptopCol[i] || BLANK14}`;
      combined.push(`${left}${middle}${right}`);
    }

    // ─── TOP BAR ────────────────────────────────────────────────────────────
    const topBar = `${C.bold}${C.white} ⬡  ATLAS${C.reset}  ${C.gray}${dayStr}, ${dateStr}${C.reset}`;
    const hint   = `${C.gray}[q] quit${C.reset}`;
    const gap    = cols - visLen(topBar) - visLen(hint) - 2;
    wl(`  ${topBar}${' '.repeat(Math.max(1, gap))}${hint}  `);
    wl(`  ${C.gray}${'─'.repeat(Math.max(0, cols - 4))}${C.reset}`);

    // ─── CLOCK + MASCOT ─────────────────────────────────────────────────────
    wl();
    for (const row of combined) wl(row);
    wl();

    // ─── ACTIVE FOCUS ───────────────────────────────────────────────────────
    wl(`  ${C.bold}${C.magenta}▸ ACTIVE FOCUS${C.reset}`);
    wl(`  ${C.gray}${'─'.repeat(Math.max(0, cols - 4))}${C.reset}`);

    if (hasSession) {
      let label = `${C.brightRed}● FOCUS${C.reset}`;
      if (sessionType === 'break') label = `${C.green}● BREAK${C.reset}`;
      if (pomState === 'paused') label = `${C.yellow}● PAUSED${C.reset}`;
      
      const pct     = Math.min(1, 1 - sessionRemaining / sessionDuration);
      const barW    = Math.max(10, cols - 22);
      const filled  = Math.round(pct * barW);
      
      const barColor = pomState === 'paused' ? C.yellow : (sessionType === 'break' ? C.green : C.brightRed);
      const barStr  = `${barColor}${'█'.repeat(filled)}${C.gray}${'░'.repeat(barW - filled)}${C.reset}`;
      
      const timeStr2 = padL(formatTime(Math.ceil(sessionRemaining / 1000)), 5);
      
      wl(`  ${label}  ${C.white}${sessionTitle}${C.reset}`);
      wl(`  ${barStr}  ${C.white}${timeStr2}${C.reset}`);
    } else {
      wl(`  ${C.gray}No active session  ·  run ${C.reset}${C.white}atlas start${C.reset}${C.gray} to begin focusing${C.reset}`);
      wl();
    }

    // ─── UPCOMING SCHEDULE ─────────────────────────────────────────────────
    wl();
    wl(`  ${C.bold}${C.cyan}▸ UPCOMING SCHEDULE${C.reset}`);
    wl(`  ${C.gray}${'─'.repeat(Math.max(0, cols - 4))}${C.reset}`);

    let eventsShown = false;
    if (fs.existsSync(calendarFile)) {
      try {
        const events = JSON.parse(fs.readFileSync(calendarFile, 'utf8'));
        const upcoming = events
          .filter(e => {
            const t = parseTime(e.start?.dateTime || e.start?.date);
            return t && t > now.getTime();
          })
          .sort((a, b) =>
            parseTime(a.start?.dateTime || a.start?.date) -
            parseTime(b.start?.dateTime || b.start?.date)
          )
          .slice(0, 3);

        if (upcoming.length > 0) {
          eventsShown = true;
          for (const e of upcoming) {
            const t       = new Date(e.start?.dateTime || e.start?.date);
            const timeTag = format12Hour(t).trim();
            const title   = trunc(e.summary || '', cols - 22);
            wl(`  ${C.yellow}◆${C.reset}  ${C.gray}${timeTag}${C.reset}  ${C.white}${title}${C.reset}`);
          }
        }
      } catch (_) {}
    }

    if (!eventsShown) {
      wl(`  ${C.gray}Nothing scheduled coming up.${C.reset}`);
    }

    wl();
    wl(`  ${C.gray}${'─'.repeat(Math.max(0, cols - 4))}${C.reset}`);

    // clear anything below
    process.stdout.write('\x1B[J');
  }
}
