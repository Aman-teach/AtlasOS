import * as p from '@clack/prompts';
import { C } from './utils.js';

function parseDateTimeStr(inputStr) {
  const parts = inputStr.trim().split(/[\sT]+/);
  const datePart = parts[0];
  const timePart = parts.slice(1).join('');
  
  if (!timePart) return { date: datePart, time: null };
  
  let hr = 0, min = 0;
  const ampmMatch = timePart.toLowerCase().match(/^(\d{1,2})(?::(\d{2}))?(am|pm)$/);
  if (ampmMatch) {
    hr = parseInt(ampmMatch[1], 10);
    min = ampmMatch[2] ? parseInt(ampmMatch[2], 10) : 0;
    if (ampmMatch[3] === 'pm' && hr < 12) hr += 12;
    if (ampmMatch[3] === 'am' && hr === 12) hr = 0;
  } else {
    const tp = timePart.split(':');
    hr = parseInt(tp[0], 10);
    min = tp[1] ? parseInt(tp[1], 10) : 0;
  }
  const pad = (n) => (isNaN(n) ? '00' : n.toString().padStart(2, '0'));
  return { date: datePart, time: `${pad(hr)}:${pad(min)}:00` };
}

export async function selectTask(tasks, areas) {
  if (!tasks.length) {
    p.note('No tasks available.', 'Clear sky');
    return null;
  }

  const options = tasks.map(t => {
    const area = areas.get(t.lifeAreaId) || '-';
    const min = t.sessionDurationMin || t.estimateMin || 25;
    const priorityColor = t.priority === 'high' ? C.red : t.priority === 'medium' ? C.yellow : C.gray;
    
    return {
      value: t.id,
      label: `${priorityColor}●${C.reset} ${t.title} ${C.gray}(${area} / ${min}m)${C.reset}`,
      hint: `Status: ${t.status} | Priority: ${t.priority} | Focus: ${t.accumulatedFocusMin || 0}m`
    };
  });

  options.unshift({ value: 'create_new_task', label: `${C.brightGreen}+ Create New Task${C.reset}` });
  options.push({ value: 'exit', label: `${C.gray}Exit${C.reset}` });

  const selectedId = await p.select({
    message: 'Select a task:',
    options,
    maxItems: 15
  });

  if (p.isCancel(selectedId) || selectedId === 'exit') return null;
  if (selectedId === 'create_new_task') return { _create: true };
  return tasks.find(t => t.id === selectedId);
}

export async function taskActionMenu(task) {
  const action = await p.select({
    message: `Action for: ${task.title}`,
    options: [
      { value: 'start', label: 'Start Focus Session' },
      { value: 'complete', label: 'Mark Complete' },
      { value: 'edit', label: 'Edit Task Details' },
      { value: 'view', label: 'View Details' },
      { value: 'delete', label: 'Delete Task' },
      { value: 'cancel', label: 'Cancel' }
    ]
  });
  
  if (p.isCancel(action)) return 'cancel';
  return action;
}

export async function editTaskPrompt(task, tagsList = []) {
  const title = await p.text({
    message: 'Task Title',
    initialValue: task.title,
  });
  if (p.isCancel(title)) return null;

  const priority = await p.select({
    message: 'Priority',
    initialValue: task.priority || 'medium',
    options: [
      { value: 'high', label: 'High' },
      { value: 'medium', label: 'Medium' },
      { value: 'low', label: 'Low' }
    ]
  });
  if (p.isCancel(priority)) return null;

  const status = await p.select({
    message: 'Status',
    initialValue: task.status || 'todo',
    options: [
      { value: 'todo', label: 'To Do' },
      { value: 'in_progress', label: 'In Progress' },
      { value: 'done', label: 'Done' }
    ]
  });
  if (p.isCancel(status)) return null;

  const tagOptions = tagsList.map(t => ({ value: t.$id, label: t.name }));
  let selectedTags = undefined;
  if (tagOptions.length > 0) {
    const existingTags = (task.tagIds || []).filter(t => !t.startsWith('lifeAreaId:'));
    selectedTags = await p.multiselect({
      message: 'Select Tags (SPACE to select, ENTER to confirm)',
      options: tagOptions,
      initialValues: existingTags,
      required: false,
    });
    if (p.isCancel(selectedTags)) return null;
  }

  const scheduledFor = await p.text({
    message: 'Scheduled Date & Time (YYYY-MM-DD HH:mm or leave blank)',
    initialValue: task.scheduledFor ? task.scheduledFor.replace('T', ' ').substring(0, 16) : '',
  });
  if (p.isCancel(scheduledFor)) return null;

  const sessionCount = await p.text({
    message: 'Pomodoro Sessions (e.g. 2, 4, or leave blank)',
  });
  if (p.isCancel(sessionCount)) return null;

  let sessionDurationMin = '';
  if (sessionCount.trim()) {
    sessionDurationMin = await p.select({
      message: 'Minutes per Pomodoro Session',
      initialValue: '25',
      options: [
        { value: '15', label: '15 min' },
        { value: '25', label: '25 min' },
        { value: '30', label: '30 min' },
        { value: '45', label: '45 min' },
        { value: '50', label: '50 min' },
        { value: '60', label: '60 min' }
      ]
    });
    if (p.isCancel(sessionDurationMin)) return null;
  }

  const notes = await p.text({
    message: 'Notes / Context',
    initialValue: task.notes || '',
  });
  if (p.isCancel(notes)) return null;

  const updates = { 
    title, 
    priority, 
    status, 
    notes,
    leverageScore: priority === 'high' ? 80 : priority === 'medium' ? 50 : 20
  };
  
  if (selectedTags !== undefined) {
    const existingLifeArea = (task.tagIds || []).find(t => t.startsWith('lifeAreaId:'));
    updates.tagIds = selectedTags;
    if (existingLifeArea) updates.tagIds.push(existingLifeArea);
  }
  
  if (scheduledFor.trim()) {
    const parsed = parseDateTimeStr(scheduledFor.trim());
    updates.scheduledFor = parsed.date;
    if (parsed.time) {
      try {
        const d = new Date(`${parsed.date}T${parsed.time}`);
        if (!isNaN(d.getTime())) updates.reminderTime = d.toISOString();
      } catch (e) {}
    }
  }
  
  if (sessionCount.trim() && sessionDurationMin) {
    const count = parseInt(sessionCount.trim(), 10);
    const min = parseInt(sessionDurationMin, 10);
    if (!isNaN(count)) {
      updates.defaultFocusMin = min;
      updates.estimateMin = count * min;
      // append ATLAS_EXTRAS metadata to notes so it works with local CLI pomodoro runner
      updates.notes = `${notes}\n\n<!--ATLAS_EXTRAS:${JSON.stringify({sessionCount: count, sessionDurationMin: min})}-->`.trim();
    }
  }

  return updates;
}

export async function createTaskPrompt(areas, tagsList = []) {
  const title = await p.text({
    message: 'Task Title',
    placeholder: 'e.g., Edit new video...'
  });
  if (p.isCancel(title)) return null;

  const priority = await p.select({
    message: 'Priority',
    initialValue: 'medium',
    options: [
      { value: 'high', label: 'High' },
      { value: 'medium', label: 'Medium' },
      { value: 'low', label: 'Low' }
    ]
  });
  if (p.isCancel(priority)) return null;
  
  const areaOptions = Array.from(areas.entries()).map(([id, name]) => ({ value: id, label: name }));
  areaOptions.unshift({ value: 'none', label: 'None' });
  
  const lifeAreaId = await p.select({
    message: 'Life Area',
    options: areaOptions
  });
  if (p.isCancel(lifeAreaId)) return null;

  const tagOptions = tagsList.map(t => ({ value: t.$id, label: t.name }));
  let selectedTags = [];
  if (tagOptions.length > 0) {
    selectedTags = await p.multiselect({
      message: 'Select Tags (SPACE to select, ENTER to confirm)',
      options: tagOptions,
      required: false,
    });
    if (p.isCancel(selectedTags)) return null;
  }

  const dateChoice = await p.select({
    message: 'Schedule Date',
    options: [
      { value: 'today', label: 'Today' },
      { value: 'tomorrow', label: 'Tomorrow' },
      { value: 'custom', label: 'Custom Date' },
      { value: 'none', label: 'No Date (Backlog)' }
    ]
  });
  if (p.isCancel(dateChoice)) return null;

  let chosenDate = '';
  if (dateChoice === 'today') {
    chosenDate = new Date().toISOString().substring(0, 10);
  } else if (dateChoice === 'tomorrow') {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    chosenDate = d.toISOString().substring(0, 10);
  } else if (dateChoice === 'custom') {
    const custom = await p.text({
      message: 'Enter Date (YYYY-MM-DD)',
      placeholder: new Date().toISOString().substring(0, 10)
    });
    if (p.isCancel(custom)) return null;
    chosenDate = custom.trim();
  }

  let chosenTime = '';
  if (chosenDate !== '') {
    const timePrompt = await p.text({
      message: 'Time (e.g. 9am, 2:30pm, 14:30) or leave blank',
      placeholder: 'e.g. 9am'
    });
    if (p.isCancel(timePrompt)) return null;
    chosenTime = timePrompt.trim();
  }

  const sessionCount = await p.text({
    message: 'Pomodoro Sessions (e.g. 2, 4, or leave blank)',
  });
  if (p.isCancel(sessionCount)) return null;

  let sessionDurationMin = '';
  if (sessionCount.trim()) {
    sessionDurationMin = await p.select({
      message: 'Minutes per Pomodoro Session',
      initialValue: '25',
      options: [
        { value: '15', label: '15 min' },
        { value: '25', label: '25 min' },
        { value: '30', label: '30 min' },
        { value: '45', label: '45 min' },
        { value: '50', label: '50 min' },
        { value: '60', label: '60 min' }
      ]
    });
    if (p.isCancel(sessionDurationMin)) return null;
  }

  const notes = await p.text({
    message: 'Notes / Context',
    placeholder: '(Optional)'
  });
  if (p.isCancel(notes)) return null;

  const newTask = { 
    title, 
    priority, 
    status: 'todo',
    notes,
    tagIds: selectedTags,
    leverageScore: priority === 'high' ? 80 : priority === 'medium' ? 50 : 20
  };

  if (lifeAreaId !== 'none') {
    newTask.tagIds.push(`lifeAreaId:${lifeAreaId}`);
  }

  if (chosenDate) {
    newTask.scheduledFor = chosenDate;
    if (chosenTime) {
      try {
        const parsed = parseDateTimeStr(`${chosenDate} ${chosenTime}`);
        if (parsed.time) {
          const d = new Date(`${parsed.date}T${parsed.time}`);
          if (!isNaN(d.getTime())) newTask.reminderTime = d.toISOString();
        }
      } catch (e) {
        // ignore invalid time
      }
    }
  } else {
    newTask.scheduledFor = new Date().toISOString().substring(0, 10);
  }

  if (sessionCount.trim() && sessionDurationMin) {
    const count = parseInt(sessionCount.trim(), 10);
    const min = parseInt(sessionDurationMin, 10);
    if (!isNaN(count)) {
      newTask.defaultFocusMin = min;
      newTask.estimateMin = count * min;
      // append ATLAS_EXTRAS metadata to notes so it works with local CLI pomodoro runner
      newTask.notes = `${notes}\n\n<!--ATLAS_EXTRAS:${JSON.stringify({sessionCount: count, sessionDurationMin: min})}-->`.trim();
    }
  }

  return newTask;
}

export async function habitMenu(habits) {
  const options = [
    { value: 'create_new_habit', label: '+ Create New Habit' },
    ...habits.map(h => ({
      value: h.$id,
      label: `${h.done === 'yes' ? '✅' : h.done === 'missed' ? '❌' : '⬜'} ${h.habit} (Streak: ${h.streak})`
    }))
  ];

  const selectedId = await p.select({
    message: 'Select a habit:',
    options,
    maxItems: 15
  });

  if (p.isCancel(selectedId) || selectedId === 'exit') return null;
  if (selectedId === 'create_new_habit') return { _create: true };
  return habits.find(h => h.$id === selectedId);
}

export async function habitActionMenu(habit) {
  const action = await p.select({
    message: `Action for: ${habit.habit}`,
    options: [
      { value: 'completed', label: 'Log Completed (✅)' },
      { value: 'missed', label: 'Log Missed (❌)' },
      { value: 'delete', label: 'Delete Habit' },
      { value: 'cancel', label: 'Cancel' }
    ]
  });
  
  if (p.isCancel(action)) return 'cancel';
  return action;
}

export async function createHabitPrompt() {
  const habitName = await p.text({
    message: 'Habit Name',
    placeholder: 'e.g. Read for 20 minutes',
    validate: (value) => {
      if (!value.trim()) return 'Habit name is required';
    }
  });
  if (p.isCancel(habitName)) return null;

  const frequency = await p.select({
    message: 'Frequency',
    initialValue: 'daily',
    options: [
      { value: 'daily', label: 'Daily' },
      { value: 'weekly', label: 'Weekly' },
      { value: 'weekdays', label: 'Weekdays' },
      { value: 'weekends', label: 'Weekends' }
    ]
  });
  if (p.isCancel(frequency)) return null;

  return {
    habitName: habitName.trim(),
    name: habitName.trim(), // backward compatibility
    frequency,
    $permissions: [],
  };
}
