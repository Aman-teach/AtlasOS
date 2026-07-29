import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import notifier from 'node-notifier';

// The state file to watch
const STATE_FILE = path.join(path.resolve(process.cwd(), '..'), '.atlas-pomodoro.json');
// Wait, process.cwd() might be wrong if started from elsewhere. 
// It's better to pass the root directory as an argument.
const rootDir = process.argv[2];
if (!rootDir) process.exit(1);

const pomodoroFile = path.join(rootDir, '.atlas-pomodoro.json');
const calendarFile = path.join(rootDir, '.atlas-calendar-cache.json');

const notifiedEvents = new Set();

function check() {
  if (!fs.existsSync(pomodoroFile)) {
    // If the file is deleted (e.g. by 'atlas cancel'), we exit gracefully
    process.exit(0);
  }

  let state;
  try {
    state = JSON.parse(fs.readFileSync(pomodoroFile, 'utf8'));
  } catch (e) {
    // File might be in the middle of being written, try again next tick
    setTimeout(check, 1000);
    return;
  }

  const endsAt = new Date(state.endsAt).getTime();
  const now = Date.now();

  // Check Calendar Cache
  if (fs.existsSync(calendarFile)) {
    try {
      const gcalEvents = JSON.parse(fs.readFileSync(calendarFile, 'utf8'));
      for (const e of gcalEvents) {
        const startTimeStr = e.start?.dateTime;
        if (!startTimeStr) continue;
        const startTime = new Date(startTimeStr).getTime();
        const diffMins = (startTime - now) / 60000;
        
        // Notify if it's within 10 minutes and hasn't been notified yet
        if (diffMins > 0 && diffMins <= 10 && !notifiedEvents.has(e.id)) {
          notifiedEvents.add(e.id);
          notifier.notify({
            title: '📅 Upcoming Calendar Event',
            message: `Starts in ${Math.round(diffMins)} mins: ${e.summary}`,
            sound: true,
            wait: false
          });
        }
      }
    } catch(err) {}
  }

  if (now >= endsAt) {
    // Timer is done! Send a notification
    notifier.notify({
      title: 'Atlas Copilot',
      message: `Focus session complete: ${state.taskTitle || 'Pomodoro'}`,
      sound: true,
      wait: false
    });

    // Exit since our job is done
    process.exit(0);
  }

  // Still running, check again in 1 second
  setTimeout(check, 1000);
}

// Start checking
check();
