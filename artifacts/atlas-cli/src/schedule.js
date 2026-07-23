import * as p from '@clack/prompts';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { C } from './utils.js';
import { listDocs, patchDoc } from './api.js';
import { getCalendarEvents } from './calendar.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function getTodayStr() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseTime(isoString) {
  if (!isoString) return null;
  // Handle Appwrite ISO strings properly
  const d = new Date(isoString);
  return { h: d.getHours(), m: d.getMinutes(), t: d.getTime() };
}

function extractExtras(notes) {
  let extras = {};
  if (notes) {
    const m = notes.match(/<!--ATLAS_EXTRAS:([\s\S]*?)-->/);
    if (m) {
      try { extras = JSON.parse(m[1].trim()); } catch {}
    }
  }
  return extras;
}

function format12Hour(h, m = 0) {
  const ampm = h >= 12 ? 'PM' : 'AM';
  let hour12 = h % 12;
  if (hour12 === 0) hour12 = 12;
  return `${String(hour12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`;
}

function parse12HourInput(timeStr) {
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i);
  if (!match) return null;
  let hh = parseInt(match[1], 10);
  const mm = parseInt(match[2], 10);
  const ampm = match[3].toLowerCase();
  
  if (ampm === 'pm' && hh < 12) hh += 12;
  if (ampm === 'am' && hh === 12) hh = 0;
  
  return { hh, mm };
}

export async function showSchedule() {
  let allTasks = [], allSessions = [], gcalEvents = [];
  try {
    [allTasks, allSessions, gcalEvents] = await Promise.all([
      listDocs('tasks', ['limit(500)']).catch(() => []),
      listDocs('focus_sessions', ['limit(100)']).catch(() => []),
      getCalendarEvents().catch((e) => {
        // Soft fail if calendar is disconnected
        return [];
      })
    ]);
    
    // Save calendar cache for background daemon
    if (gcalEvents.length > 0) {
      fs.writeFileSync(
        path.join(ROOT, '..', '.atlas-calendar-cache.json'), 
        JSON.stringify(gcalEvents, null, 2)
      );
    }
  } catch (e) {}
  
  const todayStr = getTodayStr();
  
  const todayTasks = [];
  const backlogTasks = [];

  for (const t of allTasks) {
    if (t.status !== 'todo' && t.status !== 'in_progress') continue;
    
    // Check if the scheduledFor string starts with today's local date or if it converts to today
    let isToday = false;
    if (t.scheduledFor) {
       const taskDate = new Date(t.scheduledFor);
       if (!isNaN(taskDate.getTime())) {
         const tYear = taskDate.getFullYear();
         const tMonth = String(taskDate.getMonth() + 1).padStart(2, '0');
         const tDay = String(taskDate.getDate()).padStart(2, '0');
         if (`${tYear}-${tMonth}-${tDay}` === todayStr) {
           isToday = true;
         }
       }
    }

    if (isToday) {
      t.isPlannedTask = true;
      todayTasks.push(t);
    } else {
      backlogTasks.push(t);
    }
  }

  const todaySessions = allSessions.filter(s => {
       const sessionDate = new Date(s.startedAt);
       if (!isNaN(sessionDate.getTime())) {
         const sYear = sessionDate.getFullYear();
         const sMonth = String(sessionDate.getMonth() + 1).padStart(2, '0');
         const sDay = String(sessionDate.getDate()).padStart(2, '0');
         return `${sYear}-${sMonth}-${sDay}` === todayStr;
       }
       return false;
  }).map(s => {
       const task = allTasks.find(t => t.$id === s.taskId);
       return {
         isLoggedSession: true,
         scheduledFor: s.startedAt,
         title: task ? task.title : 'Deleted Task',
         estimateMin: s.actualMin || 0,
       };
  });

  const formattedGcalEvents = gcalEvents.map(e => {
    const startTime = e.start?.dateTime || e.start?.date || new Date().toISOString();
    const endTime = e.end?.dateTime || e.end?.date;
    let est = 30;
    if (e.start?.dateTime && e.end?.dateTime) {
      est = Math.round((new Date(e.end.dateTime).getTime() - new Date(e.start.dateTime).getTime()) / 60000);
    }
    return {
      isCalendarEvent: true,
      scheduledFor: startTime,
      endTime: endTime,
      title: e.summary || '(No Title)',
      estimateMin: Math.max(15, est)
    };
  });

  while (true) {
    const timelineItems = [...todayTasks, ...todaySessions, ...formattedGcalEvents]
      .sort((a, b) => new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime());

    console.clear();
    const d = new Date();
    const formattedDate = d.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    
    console.log(`\n${C.bold}${C.brightGreen}Atlas Daily Planner${C.reset} - ${formattedDate}`);
    console.log(`  ${C.magenta}■ Calendar Event${C.reset}   ${C.cyan}■ Planned Task${C.reset}   ${C.brightBlue}■ Completed Session${C.reset}\n`);

    if (timelineItems.length === 0) {
      console.log(`${C.gray}No tasks scheduled or logged for today yet.${C.reset}\n`);
    } else {
      let lastHour = -1;
      for (const t of timelineItems) {
        const time = parseTime(t.scheduledFor);
        if (!time) continue;

        if (time.h !== lastHour) {
          console.log(`${C.yellow}[${format12Hour(time.h, 0).replace(':00 ', ' ')}]${C.reset}`);
          lastHour = time.h;
        }

        let est = 25;
        if (t.isLoggedSession) {
          est = t.estimateMin;
        } else if (t.isCalendarEvent) {
          est = t.estimateMin;
        } else {
          const extras = extractExtras(t.notes);
          est = extras.sessionCount && extras.sessionDurationMin ? extras.sessionCount * extras.sessionDurationMin : (extras.estimateMin || 25);
        }
        
        // 1 block per 15 mins
        const blocks = Math.max(1, Math.ceil(est / 15));
        const bar = '█'.repeat(blocks);
        
        let barColor = C.cyan;
        let suffix = ` - ${C.gray}Planned${C.reset}`;
        let timeDisplay = `[${est}m]`;
        
        if (t.isLoggedSession) {
          barColor = C.brightBlue;
          suffix = ` - ${C.brightBlue}✓ Logged${C.reset}`;
        } else if (t.isCalendarEvent) {
          barColor = C.magenta;
          suffix = ` - ${C.magenta}Calendar${C.reset}`;
          
          if (t.endTime) {
            const endParsed = parseTime(t.endTime);
            if (endParsed) {
              timeDisplay = `[${format12Hour(time.h, time.m).trim()} to ${format12Hour(endParsed.h, endParsed.m).trim()}]`;
            }
          }
        }
        
        const timeFmt = format12Hour(time.h, time.m);
        console.log(`  ${C.gray}│${C.reset} ${C.brightGreen}${timeFmt}${C.reset} ${barColor}${bar}${C.reset} ${t.title} ${C.gray}${timeDisplay}${C.reset}${suffix}`);
      }
      console.log();
    }

    const action = await p.select({
      message: 'Planner Options',
      options: [
        { value: 'schedule', label: 'Schedule a Task from Backlog' },
        { value: 'reschedule', label: 'Reschedule a Today Task' },
        { value: 'exit', label: 'Exit Planner' }
      ]
    });

    if (p.isCancel(action) || action === 'exit') break;

    if (action === 'schedule') {
      const taskChoices = backlogTasks.map(t => ({ value: t.$id, label: t.title }));
      if (taskChoices.length === 0) {
        p.outro('No backlog tasks available.');
        continue;
      }
      const selectedId = await p.select({
        message: 'Select a task to schedule for today:',
        options: taskChoices,
        maxItems: 15
      });
      if (p.isCancel(selectedId)) continue;
      
      const timeStr = await p.text({
        message: 'Time (e.g., 09:00 AM or 02:30 PM)',
        placeholder: '09:00 AM',
        validate: (v) => !/^\d{1,2}:\d{2}\s*(am|pm)$/i.test(v) ? 'Format must be HH:MM AM/PM' : undefined
      });
      if (p.isCancel(timeStr)) continue;

      // Construct proper date object for local time
      const parsed = parse12HourInput(timeStr);
      const d = new Date();
      d.setHours(parsed.hh, parsed.mm, 0, 0);
      const isoStr = d.toISOString();

      try {
        await patchDoc('tasks', selectedId, { scheduledFor: isoStr });
        const updatedTask = backlogTasks.find(t => t.$id === selectedId);
        updatedTask.scheduledFor = isoStr;
        todayTasks.push(updatedTask);
        todayTasks.sort((a, b) => new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime());
        backlogTasks.splice(backlogTasks.findIndex(t => t.$id === selectedId), 1);
        p.note('Task scheduled!', 'Success');
      } catch (e) {
        p.note(`Failed to schedule: ${e.message}`, 'Error');
      }
    } else if (action === 'reschedule') {
      const taskChoices = todayTasks.map(t => ({ value: t.$id, label: t.title }));
      if (taskChoices.length === 0) continue;
      const selectedId = await p.select({
        message: 'Select a task to reschedule:',
        options: taskChoices
      });
      if (p.isCancel(selectedId)) continue;

      const timeStr = await p.text({
        message: 'New Time (e.g., 02:30 PM) or blank to unschedule',
        placeholder: '02:30 PM',
        validate: (v) => (v.trim() && !/^\d{1,2}:\d{2}\s*(am|pm)$/i.test(v)) ? 'Format must be HH:MM AM/PM or blank' : undefined
      });
      if (p.isCancel(timeStr)) continue;

      try {
        if (!timeStr.trim()) {
           await patchDoc('tasks', selectedId, { scheduledFor: null });
           const t = todayTasks.find(x => x.$id === selectedId);
           t.scheduledFor = null;
           backlogTasks.push(t);
           todayTasks.splice(todayTasks.findIndex(x => x.$id === selectedId), 1);
        } else {
           const parsed = parse12HourInput(timeStr);
           const d = new Date();
           d.setHours(parsed.hh, parsed.mm, 0, 0);
           const isoStr = d.toISOString();
           
           await patchDoc('tasks', selectedId, { scheduledFor: isoStr });
           const t = todayTasks.find(x => x.$id === selectedId);
           t.scheduledFor = isoStr;
           todayTasks.sort((a, b) => new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime());
        }
        p.note('Schedule updated!', 'Success');
      } catch (e) {
        p.note(`Failed to update: ${e.message}`, 'Error');
      }
    }
  }
}
