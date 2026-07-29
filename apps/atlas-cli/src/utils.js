export const C = {
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  bold: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  brightGreen: '\x1b[92m',
  brightRed: '\x1b[91m',
  brightMagenta: '\x1b[95m',
  brightBlue: '\x1b[94m',
  gray: '\x1b[90m',
  black: '\x1b[30m',
  white: '\x1b[37m',
  bgCyan: '\x1b[46m',
  bgWhite: '\x1b[47m',
};

export function shortId(id) {
  return String(id || '').slice(-6);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function formatClock(timestamp) {
  const d = new Date(timestamp);
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
}
