import { useMemo } from 'react';
import { useAtlas } from '@/context/AtlasContext';
import { calculateHabitStats } from '@/utils/habitStats';

const getLocalYMD = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const getPastDays = (numDays: number) => {
  return Array.from({length: numDays}, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (numDays - 1 - i));
    return getLocalYMD(d);
  });
};

export const useStatsData = (chartMode: 'Daily' | 'Weekly', colors: any) => {
  const { tasks, focusSessions, lifeAreas, habits, habitLogs, projects, dailyFocusGoal } = useAtlas();

  const todayStr = getLocalYMD(new Date());
  const now = new Date();
  const dayOfWeek = now.getDay() || 7; 
  const monday = new Date(now);
  monday.setDate(now.getDate() - dayOfWeek + 1);
  const mondayStr = getLocalYMD(monday);

  const focusStats = useMemo(() => {
    let todayFocusMin = 0;
    let weekFocusMin = 0;
    let totalFocusMin = 0;
    let todayPomos = 0;
    let weekPomos = 0;
    let totalPomos = 0;

    focusSessions.forEach(s => {
      const date = getLocalYMD(new Date(s.startedAt));
      const min = s.actualMin || 0;
      totalFocusMin += min;
      totalPomos += 1;
      
      if (date >= mondayStr) {
        weekFocusMin += min;
        weekPomos += 1;
      }
      if (date === todayStr) {
        todayFocusMin += min;
        todayPomos += 1;
      }
    });

    return {
      todayFocusHours: (todayFocusMin / 60).toFixed(1),
      weekFocusHours: (weekFocusMin / 60).toFixed(1),
      totalFocusHours: (totalFocusMin / 60).toFixed(1),
      todayPomos,
      weekPomos,
      totalPomos,
      todayFocusMin
    };
  }, [focusSessions, mondayStr, todayStr]);

  const last7Days = useMemo(() => getPastDays(7), []);
  const recordsGrid = useMemo(() => {
    const grid: (string|null)[][] = Array(7).fill(null).map(() => Array(24).fill(null));
    focusSessions.forEach(s => {
      const date = getLocalYMD(new Date(s.startedAt));
      const dayIndex = last7Days.indexOf(date);
      if (dayIndex !== -1) {
        const hour = new Date(s.startedAt).getHours();
        const task = tasks.find(t => t.id === s.taskId);
        let cellColor = colors.primary; 
        if (task) {
          if (task.priority === 'high') cellColor = colors.healthColor;
          else if (task.priority === 'medium') cellColor = colors.businessColor;
          else if (task.priority === 'low') cellColor = colors.craftColor;
        }
        grid[dayIndex][hour] = cellColor;
      }
    });
    return grid;
  }, [focusSessions, last7Days, tasks, colors]);

  const goalStats = useMemo(() => {
    const dailyMins: Record<string, number> = {};
    focusSessions.forEach(s => {
      const d = getLocalYMD(new Date(s.startedAt));
      dailyMins[d] = (dailyMins[d] || 0) + (s.actualMin || 0);
    });
    const focusDaysCount = Object.keys(dailyMins).length;
    const goalMetCount = Object.values(dailyMins).filter(m => m >= dailyFocusGoal).length;
    const rate = focusDaysCount > 0 ? Math.round((goalMetCount / focusDaysCount) * 100) : 0;
    
    const weeklyGoalSuccess = getPastDays(7).map(date => {
      const mins = dailyMins[date] || 0;
      return {
        date,
        mins,
        met: mins >= dailyFocusGoal
      };
    });

    return { focusDaysCount, goalMetCount, rate, weeklyGoalSuccess, dailyMins };
  }, [focusSessions, dailyFocusGoal]);

  const focusChartData = useMemo(() => {
    const labels: string[] = [];
    const data: number[] = [];
    
    if (chartMode === 'Daily') {
      const days = getPastDays(7);
      days.forEach(d => {
        const [y, m, day] = d.split('-');
        const localDate = new Date(parseInt(y), parseInt(m) - 1, parseInt(day));
        labels.push(localDate.toLocaleDateString('en-US', { weekday: 'narrow' }));
        const mins = focusSessions.filter(s => getLocalYMD(new Date(s.startedAt)) === d).reduce((acc, s) => acc + (s.actualMin || 0), 0);
        data.push(Math.round(mins / 60 * 10) / 10);
      });
    } else {
      for (let i = 3; i >= 0; i--) {
        labels.push(`W${4-i}`);
        const end = new Date(); end.setDate(end.getDate() - i*7);
        const start = new Date(end); start.setDate(start.getDate() - 7);
        const mins = focusSessions.filter(s => {
          const d = new Date(s.startedAt);
          return d > start && d <= end;
        }).reduce((acc, s) => acc + (s.actualMin || 0), 0);
        data.push(Math.round(mins / 60 * 10) / 10);
      }
    }
    return { labels, data };
  }, [chartMode, focusSessions]);

  const taskStats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter(t => t.status === 'done').length;
    const pending = total - completed;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    let highCompleted = 0, highTotal = 0;
    let medCompleted = 0, medTotal = 0;
    let lowCompleted = 0, lowTotal = 0;

    tasks.forEach(t => {
      if (t.priority === 'high') {
        highTotal++;
        if (t.status === 'done') highCompleted++;
      } else if (t.priority === 'medium') {
        medTotal++;
        if (t.status === 'done') medCompleted++;
      } else {
        lowTotal++;
        if (t.status === 'done') lowCompleted++;
      }
    });

    const areaDistribution = lifeAreas.map(area => {
      const areaTasks = tasks.filter(t => t.lifeAreaId === area.id);
      const totalArea = areaTasks.length;
      const completedArea = areaTasks.filter(t => t.status === 'done').length;
      
      const high = areaTasks.filter(t => t.priority === 'high');
      const med = areaTasks.filter(t => t.priority === 'medium');
      const low = areaTasks.filter(t => t.priority === 'low');

      return {
        id: area.id,
        name: area.name,
        total: totalArea,
        completed: completedArea,
        rate: totalArea > 0 ? Math.round((completedArea / totalArea) * 100) : 0,
        highCompleted: high.filter(t => t.status === 'done').length,
        highTotal: high.length,
        medCompleted: med.filter(t => t.status === 'done').length,
        medTotal: med.length,
        lowCompleted: low.filter(t => t.status === 'done').length,
        lowTotal: low.length
      };
    });

    const activeProjects = projects.filter(p => p.status === 'active' || p.status === 'completed');
    const projectDistribution = activeProjects.map(proj => {
      const projTasks = tasks.filter(t => t.projectId === proj.id);
      const totalProj = projTasks.length;
      const completedProj = projTasks.filter(t => t.status === 'done').length;
      return {
        id: proj.id,
        title: proj.title,
        status: proj.status,
        total: totalProj,
        completed: completedProj,
        rate: totalProj > 0 ? Math.round((completedProj / totalProj) * 100) : 0
      };
    }).filter(pd => pd.total > 0); 

    return {
      total,
      completed,
      pending,
      completionRate,
      high: { completed: highCompleted, total: highTotal },
      medium: { completed: medCompleted, total: medTotal },
      low: { completed: lowCompleted, total: lowTotal },
      areaDistribution,
      projectDistribution
    };
  }, [tasks, lifeAreas, projects]);

  const habitStatsSummary = useMemo(() => {
    if (habits.length === 0) return { avgStreak: 0, bestStreak: 0, consistency: 0, list: [] };

    let totalStreaks = 0;
    let bestStreak = 0;
    let totalLogsCount = habitLogs.length;
    let completedLogsCount = habitLogs.filter(l => l.completionStatus === 'done' || l.completionStatus === 'completed').length;

    const list = habits.map(h => {
      const stats = calculateHabitStats(h, habitLogs);
      totalStreaks += stats.currentStreak;
      if (stats.longestStreak > bestStreak) bestStreak = stats.longestStreak;

      const last7DaysMap = getPastDays(7).map(date => {
        const log = habitLogs.find(l => l.habitId === h.id && l.date.startsWith(date));
        return {
          date,
          status: log ? log.completionStatus : 'none'
        };
      });

      return {
        id: h.id,
        name: h.habitName,
        currentStreak: stats.currentStreak,
        longestStreak: stats.longestStreak,
        completionRate: Math.round(stats.completionRate * 100),
        last7DaysMap
      };
    });

    const avgStreak = Math.round(totalStreaks / habits.length);
    const consistency = totalLogsCount > 0 ? Math.round((completedLogsCount / totalLogsCount) * 100) : 0;

    return { avgStreak, bestStreak, consistency, list };
  }, [habits, habitLogs]);

  return {
    todayStr,
    focusStats,
    recordsGrid,
    goalStats,
    focusChartData,
    taskStats,
    habitStatsSummary
  };
};
