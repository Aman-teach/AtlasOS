import * as p from '@clack/prompts';
import { C } from './utils.js';
import { listDocs, getLifeAreas, getConfig } from './api.js';

function getDaysAgo(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(0, 0, 0, 0);
  return d;
}

function filterByTimeframe(dateStr, timeframe) {
  if (!dateStr) return false;
  const itemDate = new Date(dateStr);
  const now = new Date();
  
  if (timeframe === 'today') {
    return itemDate.toDateString() === now.toDateString();
  } else if (timeframe === '7days') {
    return itemDate >= getDaysAgo(7);
  } else if (timeframe === 'month') {
    return itemDate.getMonth() === now.getMonth() && itemDate.getFullYear() === now.getFullYear();
  }
  return true; // all_time
}

function renderOverview(timeframe, sessions, tasks, habitLogs) {
  const filteredSessions = sessions.filter(s => filterByTimeframe(s.startedAt, timeframe));
  const filteredTasks = tasks.filter(t => t.status === 'done' && filterByTimeframe(t.$updatedAt, timeframe));
  const filteredHabitLogs = habitLogs.filter(h => filterByTimeframe(h.$createdAt, timeframe));

  const totalMin = filteredSessions.reduce((acc, s) => acc + (s.actualMin || 0), 0);
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;

  const totalLogs = filteredHabitLogs.length;
  const completedLogs = filteredHabitLogs.filter(h => h.status === 'completed').length;
  const compliance = totalLogs > 0 ? Math.round((completedLogs / totalLogs) * 100) : 0;

  const tfLabel = timeframe === 'today' ? 'Today' : timeframe === '7days' ? 'Last 7 Days' : timeframe === 'month' ? 'This Month' : 'All Time';

  console.log(`\n${C.bold}${C.brightBlue}📊 OVERVIEW - ${tfLabel}${C.reset}`);
  console.log(`${C.gray}----------------------------------------${C.reset}`);
  console.log(`  ${C.yellow}⏱️ Total Focus Time:${C.reset}  ${C.brightGreen}${hours}h ${mins}m${C.reset}`);
  console.log(`  ${C.cyan}✅ Tasks Completed:${C.reset}   ${C.brightGreen}${filteredTasks.length}${C.reset}`);
  console.log(`  ${C.magenta}🔥 Habit Compliance:${C.reset}  ${C.brightGreen}${compliance}%${C.reset} ${C.gray}(${completedLogs}/${totalLogs})${C.reset}`);
  console.log(`${C.gray}----------------------------------------${C.reset}\n`);
}

function renderBreakdown(timeframe, sessions, tasks, categories, type) {
  const filteredSessions = sessions.filter(s => filterByTimeframe(s.startedAt, timeframe));
  
  // Aggregate time by category
  const timeMap = {}; // categoryId -> min
  for (const s of filteredSessions) {
    const task = tasks.find(t => t.$id === s.taskId);
    if (!task) continue;
    
    let catId = 'unassigned';
    if (type === 'area') {
      catId = task.lifeAreaId || (task.tagIds || []).find(t => t.startsWith('lifeAreaId:'))?.split(':')[1] || 'unassigned';
    }
    if (type === 'project') {
      catId = task.projectId || (task.tagIds || []).find(t => t.startsWith('projectId:'))?.split(':')[1];
      if (!catId) {
        const matchingTag = (task.tagIds || []).find(t => categories.some(c => c.$id === t));
        if (matchingTag) catId = matchingTag;
      }
      if (!catId) catId = 'unassigned';
    }
    
    timeMap[catId] = (timeMap[catId] || 0) + (s.actualMin || 0);
  }

  const chartData = [];
  for (const [id, mins] of Object.entries(timeMap)) {
    let label = 'Unassigned';
    if (id !== 'unassigned') {
      const cat = categories.find(c => c.$id === id);
      if (cat) label = cat.title || cat.name || id;
    }
    chartData.push({ label, mins });
  }

  chartData.sort((a, b) => b.mins - a.mins);

  const title = type === 'area' ? 'LIFE AREA' : 'PROJECT';
  console.log(`\n${C.bold}${C.magenta}🎯 FOCUS BREAKDOWN BY ${title}${C.reset}`);
  console.log(`${C.gray}----------------------------------------${C.reset}`);
  
  if (chartData.length === 0) {
    console.log(`${C.gray}  No focus data in this timeframe.${C.reset}`);
  } else {
    const maxMins = Math.max(...chartData.map(c => c.mins));
    const MAX_BAR = 30;
    const barColors = [C.cyan, C.brightBlue, C.magenta, C.brightGreen, C.yellow];
    let colorIndex = 0;
    
    for (const item of chartData) {
      const hours = Math.floor(item.mins / 60);
      const rmins = item.mins % 60;
      const timeStr = `${hours}h ${rmins}m`;
      
      const blocks = Math.max(1, Math.round((item.mins / maxMins) * MAX_BAR));
      const bar = '█'.repeat(blocks);
      const color = barColors[colorIndex % barColors.length];
      
      console.log(`  ${C.yellow}${item.label.padEnd(20).substring(0, 20)}${C.reset} │ ${color}${bar}${C.reset} ${C.gray}[${timeStr}]${C.reset}`);
      colorIndex++;
    }
  }
  console.log(`${C.gray}----------------------------------------${C.reset}\n`);
}

function renderHeatmap(sessions) {
  console.log(`\n${C.bold}${C.magenta}🗺️  ACTIVITY HEATMAP (Last 12 Weeks)${C.reset}`);
  console.log(`${C.gray}----------------------------------------${C.reset}`);
  
  const WEEKS = 12;
  const daysMap = {};
  
  const now = new Date();
  now.setHours(23, 59, 59, 999);
  const startDate = new Date(now.getTime() - (WEEKS * 7 * 24 * 60 * 60 * 1000));
  
  // Aggregate mins per day
  for (const s of sessions) {
    const d = new Date(s.startedAt);
    if (d >= startDate && d <= now) {
      const key = d.toDateString();
      daysMap[key] = (daysMap[key] || 0) + (s.actualMin || 0);
    }
  }

  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  
  for (let row = 0; row < 7; row++) {
    let rowStr = `${C.gray}${daysOfWeek[row]} ${C.reset}`;
    // Find the first Sunday on or after startDate
    const startOffset = startDate.getDay();
    let current = new Date(startDate.getTime());
    current.setDate(current.getDate() - startOffset + row);
    
    for (let w = 0; w < WEEKS; w++) {
      if (current > now) break;
      const key = current.toDateString();
      const mins = daysMap[key] || 0;
      
      let block = `${C.gray}░░${C.reset}`;
      if (mins > 0 && mins <= 25) block = `${C.cyan}▒▒${C.reset}`;
      else if (mins > 25 && mins <= 90) block = `${C.brightGreen}▓▓${C.reset}`;
      else if (mins > 90) block = `${C.brightGreen}██${C.reset}`;
      
      rowStr += block + ' ';
      current.setDate(current.getDate() + 7);
    }
    console.log(rowStr);
  }
  console.log(`${C.gray}----------------------------------------${C.reset}\n`);
}

async function renderInsights(timeframe, sessions, tasks) {
  const filteredSessions = sessions.filter(s => filterByTimeframe(s.startedAt, timeframe));
  
  if (filteredSessions.length === 0) {
    p.note('Not enough data in this timeframe for AI insights.', 'Warning');
    return;
  }
  
  const s = p.spinner();
  s.start('AI is analyzing your workspace data...');
  
  // Find peak hours
  const hoursMap = {};
  for (const sess of filteredSessions) {
    const d = new Date(sess.startedAt);
    const hr = d.getHours();
    hoursMap[hr] = (hoursMap[hr] || 0) + (sess.actualMin || 0);
  }
  let peakHr = -1;
  let maxMins = -1;
  for (const [hr, mins] of Object.entries(hoursMap)) {
    if (mins > maxMins) { maxMins = mins; peakHr = parseInt(hr, 10); }
  }
  const peakTimeFmt = peakHr >= 0 ? `${peakHr}:00 to ${peakHr+1}:00` : 'Unknown';

  // Construct raw data for prompt
  const completedTasks = tasks.filter(t => t.status === 'done' && filterByTimeframe(t.$updatedAt, timeframe)).length;
  const totalMins = filteredSessions.reduce((acc, sess) => acc + (sess.actualMin || 0), 0);
  
  const prompt = `
  Analyze this productivity data for the timeframe: ${timeframe}.
  Do NOT give generic advice (like "drink water" or "take breaks").
  Give a highly curated, 2-sentence insight based strictly on these stats:
  Total Focus Mins: ${totalMins}
  Total Tasks Completed: ${completedTasks}
  Peak Productivity Hour: ${peakTimeFmt} (where they logged ${maxMins} mins of focus)
  `;

  try {
    const cfg = getConfig();
    const res = await fetch(`${cfg.ollamaUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: cfg.ollamaModel, prompt, stream: false, options: { temperature: 0.2 } }),
    });
    if (!res.ok) throw new Error('Ollama failed');
    const data = await res.json();
    
    s.stop('AI Analysis Complete');
    console.log(`\n${C.bold}${C.magenta}🤖 CURATED AI INSIGHTS${C.reset}`);
    console.log(`${C.gray}----------------------------------------${C.reset}`);
    console.log(data.response.trim());
    console.log(`${C.gray}----------------------------------------${C.reset}\n`);
  } catch (e) {
    s.stop('Failed to generate insights.');
    p.note(`Error: ${e.message}`, 'Error');
  }
}

export async function showStats() {
  p.intro(`${C.bold}${C.brightBlue}Atlas Workspace Analytics${C.reset}`);
  
  const s = p.spinner();
  s.start('Fetching workspace data...');
  
  const [tasks, focusSessions, habitLogs, projects, areas] = await Promise.all([
    listDocs('tasks', ['limit(500)']).catch(() => []),
    listDocs('focus_sessions', ['limit(500)']).catch(() => []),
    listDocs('habit_logs', ['limit(500)']).catch(() => []),
    listDocs('projects', ['limit(100)']).catch(() => []),
    listDocs('life_areas', ['limit(100)']).catch(() => [])
  ]);
  
  s.stop('Data loaded successfully.');

  let currentTimeframe = '7days';

  while (true) {
    console.clear();
    renderOverview(currentTimeframe, focusSessions, tasks, habitLogs);

    const action = await p.select({
      message: 'Select a view to drill down:',
      options: [
        { value: 'heatmap', label: '🗺️  Activity Heatmap (GitHub Style)' },
        { value: 'breakdown_area', label: '🎯 Focus by Life Area' },
        { value: 'breakdown_project', label: '🚀 Focus by Project' },
        { value: 'insights', label: '🤖 AI Productivity Insights' },
        { value: 'timeframe', label: '⏳ Change Timeframe Filter' },
        { value: 'exit', label: '❌ Exit' }
      ]
    });

    if (p.isCancel(action) || action === 'exit') break;

    if (action === 'breakdown_area') {
      renderBreakdown(currentTimeframe, focusSessions, tasks, areas, 'area');
      await p.text({ message: 'Press Enter to go back...' });
    } else if (action === 'breakdown_project') {
      renderBreakdown(currentTimeframe, focusSessions, tasks, projects, 'project');
      await p.text({ message: 'Press Enter to go back...' });
    } else if (action === 'heatmap') {
      renderHeatmap(focusSessions);
      await p.text({ message: 'Press Enter to go back...' });
    } else if (action === 'insights') {
      await renderInsights(currentTimeframe, focusSessions, tasks);
      await p.text({ message: 'Press Enter to go back...' });
    } else if (action === 'timeframe') {
      const tf = await p.select({
        message: 'Select Timeframe:',
        initialValue: currentTimeframe,
        options: [
          { value: 'today', label: 'Today' },
          { value: '7days', label: 'Last 7 Days' },
          { value: 'month', label: 'This Month' },
          { value: 'all_time', label: 'All Time' }
        ]
      });
      if (!p.isCancel(tf)) currentTimeframe = tf;
    } else {
      p.note(`The '${action}' view is under construction in this file chunk!`, 'Info');
      const wait = await p.text({ message: 'Press Enter to continue...' });
    }
  }
}
