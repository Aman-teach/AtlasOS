import { Habit, HabitLog } from '../types/atlas';

export interface HabitStats {
  currentStreak: number;
  longestStreak: number;
  totalLogs: number;
  lastLogDate: string | null;
  completionRate: number; // 0 to 1
  isCompletedToday: boolean;
  historyMap: Record<string, 'success' | 'fail' | 'none'>;
  bestDayOfWeek: string | null;
  worstDayOfWeek: string | null;
  smartInsight: string | null;
  habitScore: number; // 0 to 100
  monthlyData: Array<{ dateStr: string, loggedValue: number, targetValue: number }>;
}

export function calculateHabitStats(habit: Habit, logs: HabitLog[]): HabitStats {
  const sortedLogs = [...logs].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  
  // A habit is successful if a log exists AND it is marked 'completed'
  // (In our app, toggle creates a 'completed' log, untoggle deletes it. If user logs manually via sheet, they might use 'missed' or 'skipped')
  const habitLogs = sortedLogs.filter(log => log.habitId === habit.id && log.completionStatus !== 'missed');
  
  const today = new Date().toISOString().split('T')[0];
  const isCompletedToday = habitLogs.some(l => l.date === today && l.completionStatus === 'completed');
  
  const lastLogDate = habitLogs.length > 0 ? habitLogs[0].date : null;

  const createdDateStr = (habit.createdAt || new Date().toISOString()).split('T')[0];
  const createdObj = new Date(createdDateStr);
  
  let currentStreak = 0;
  let longestStreak = 0;

  // Unified Streak Logic: Consecutive days where a 'completed' log exists.
  const loggedDateSet = new Set(habitLogs.filter(l => l.completionStatus === 'completed' || l.completionStatus === 'skipped').map(l => l.date.split('T')[0]));
  
  let streakDate = new Date(today);
  if (!loggedDateSet.has(today)) {
      streakDate.setDate(streakDate.getDate() - 1); // Check yesterday if not done today
  }
  
  while (true) {
      const dateStr = streakDate.toISOString().split('T')[0];
      if (dateStr < createdDateStr) break;
      if (loggedDateSet.has(dateStr)) {
          currentStreak++;
          streakDate.setDate(streakDate.getDate() - 1);
      } else {
          break;
      }
  }
  
  // Calculate Max Streak
  const chronoLogs = [...habitLogs].filter(l => l.completionStatus === 'completed' || l.completionStatus === 'skipped').reverse();
  let tempCount = 0;
  let prevDate: Date | null = null;
  
  for (const log of chronoLogs) {
      const curDateStr = log.date.split('T')[0];
      const curDate = new Date(curDateStr);
      if (!prevDate) {
          tempCount = 1;
      } else {
          const diff = Math.floor((curDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24));
          if (diff === 1) {
              tempCount++;
          } else if (diff > 1) {
              tempCount = 1;
          }
      }
      if (tempCount > longestStreak) longestStreak = tempCount;
      prevDate = curDate;
  }

  // Completion rate (last 30 days)
  const thirtyDaysAgo = new Date(today);
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const recentLogs = habitLogs.filter(l => new Date(l.date) >= thirtyDaysAgo && l.completionStatus === 'completed');
  
  const daysSinceCreation = Math.floor((new Date(today).getTime() - createdObj.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  const denom = Math.min(30, Math.max(1, daysSinceCreation));
  
  // Use unique days to protect against legacy duplicates in the database
  const uniqueRecentDates = new Set(recentLogs.map(l => l.date.split('T')[0]));
  const completionRate = Math.min(1, uniqueRecentDates.size / denom);

  // Habit Score: A proprietary blend of Completion Rate (70%) and Current Streak vs Record (30%)
  let streakScore = 0;
  if (longestStreak > 0) {
    streakScore = Math.min(1, currentStreak / (longestStreak || 1));
  } else if (currentStreak > 0) {
    streakScore = 1;
  }
  const habitScore = Math.round((completionRate * 0.7 + streakScore * 0.3) * 100);

  // History Map
  const historyMap: Record<string, 'success' | 'fail' | 'none'> = {};
  for (let i = 0; i < 28; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    
    if (d.getTime() < createdObj.getTime() && dateStr !== createdDateStr) {
      historyMap[dateStr] = 'none';
      continue;
    }
    
    if (loggedDateSet.has(dateStr)) {
      historyMap[dateStr] = 'success';
    } else {
      historyMap[dateStr] = 'fail';
    }
  }

  // Monthly Data for Bar Chart
  const monthlyData: Array<{ dateStr: string, loggedValue: number, targetValue: number }> = [];
  const targetValue = habit.durationMinutes || 1; // Default to 1 if no target set
  
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    
    // Find the log for this day
    const logForDay = habitLogs.find(l => l.date.split('T')[0] === dateStr && l.completionStatus === 'completed');
    
    // If we have a log, we use actualDurationMinutes (or 1 if not set but marked completed). If no log, it's 0.
    const loggedValue = logForDay ? (logForDay.actualDurationMinutes || targetValue) : 0;
    
    monthlyData.push({
      dateStr,
      loggedValue,
      targetValue
    });
  }

  // Day of Week Analysis
  const dayStats = [0, 0, 0, 0, 0, 0, 0];
  const dayCounts = [0, 0, 0, 0, 0, 0, 0];
  const maxDaysToAnalyze = Math.min(90, daysSinceCreation);
  
  if (maxDaysToAnalyze >= 7) {
    for (let i = 0; i < maxDaysToAnalyze; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const dayIdx = d.getDay();
      
      dayCounts[dayIdx]++;
      if (loggedDateSet.has(dateStr)) dayStats[dayIdx]++;
    }
  }

  let bestDayOfWeek: string | null = null;
  let worstDayOfWeek: string | null = null;
  let smartInsight: string | null = null;

  if (maxDaysToAnalyze >= 7 && loggedDateSet.size > 0) {
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    let bestIdx = -1;
    let worstIdx = -1;
    let bestRate = -1;
    let worstRate = 2;

    for (let i = 0; i < 7; i++) {
      if (dayCounts[i] > 0) {
        const rate = dayStats[i] / dayCounts[i];
        if (rate > bestRate) { bestRate = rate; bestIdx = i; }
        if (rate < worstRate) { worstRate = rate; worstIdx = i; }
      }
    }

    if (bestIdx !== -1 && worstIdx !== -1 && bestRate !== worstRate) {
      bestDayOfWeek = dayNames[bestIdx];
      worstDayOfWeek = dayNames[worstIdx];
      if (worstRate < 0.4) smartInsight = `You tend to struggle the most on ${worstDayOfWeek}s.`;
      else if (bestRate > 0.8) smartInsight = `You are incredibly consistent on ${bestDayOfWeek}s!`;
      else smartInsight = `Your most solid day is ${bestDayOfWeek}.`;
    } else {
      smartInsight = "You're building a solid baseline. Keep tracking!";
    }
  } else {
    smartInsight = "Track this habit for at least a week to unlock AI pattern insights.";
  }

  return {
    currentStreak,
    longestStreak,
    totalLogs: loggedDateSet.size,
    lastLogDate,
    completionRate,
    isCompletedToday,
    historyMap,
    bestDayOfWeek,
    worstDayOfWeek,
    smartInsight,
    habitScore,
    monthlyData
  };
}
