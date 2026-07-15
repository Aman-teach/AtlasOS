import { useMemo } from 'react';
import { useAtlas } from '@/context/AtlasContext';
import { LifeArea, LifeAreaState, Task, Project, Goal, FocusSession } from '@/types/atlas';

export interface DynamicLifeArea extends LifeArea {
  dynamicMomentum: number;
  dynamicState: LifeAreaState;
  trend: 'up' | 'down' | 'flat';
}

export function calculateDynamicMomentum(
  lifeAreas: LifeArea[],
  tasks: Task[],
  projects: Project[],
  goals: Goal[]
): DynamicLifeArea[] {
  // Generate the last 30 days
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dates: Date[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    dates.push(d);
  }

  return lifeAreas.map(area => {
    let currentMomentum = 0; // User requested to start at 0 to earn it
    let consecutiveDaysMissed = 0;
    
    // Calculate day by day
    for (const date of dates) {
      let joulesEarned = 0;
      
      const isSameDay = (dStr?: string) => {
        if (!dStr) return false;
        const d = new Date(dStr);
        return d.getFullYear() === date.getFullYear() && 
               d.getMonth() === date.getMonth() && 
               d.getDate() === date.getDate();
      };
      
      // Tasks completed on this day for this area
      const completedTasks = tasks.filter(
        t => t.lifeAreaId === area.id && t.status === 'done' && isSameDay(t.completedAt)
      );
      for (const t of completedTasks) {
        if (t.priority === 'high') joulesEarned += 4;
        else if (t.priority === 'medium') joulesEarned += 2;
        else joulesEarned += 1;
      }

      // Projects completed or updated on this day
      const updatedProjects = projects.filter(
        p => p.lifeAreaId === area.id && isSameDay(p.updatedAt)
      );
      joulesEarned += (updatedProjects.length * 3); // Reward for working on a project
      
      const completedProjects = projects.filter(
        p => p.lifeAreaId === area.id && p.status === 'completed' && isSameDay(p.completedAt)
      );
      joulesEarned += (completedProjects.length * 8);

      // Goals completed or updated on this day
      const updatedGoals = goals.filter(
        g => g.lifeAreaId === area.id && isSameDay(g.updatedAt) // e.g. updated progress
      );
      joulesEarned += (updatedGoals.length * 4); // Reward for making progress on macro goals

      const completedGoals = goals.filter(
        g => g.lifeAreaId === area.id && g.status === 'completed' && isSameDay(g.completedAt)
      );
      joulesEarned += (completedGoals.length * 15);

      // Apply Joules or Decay
      if (joulesEarned > 0) {
        currentMomentum = Math.min(100, currentMomentum + joulesEarned);
        consecutiveDaysMissed = 0;
      } else {
        consecutiveDaysMissed += 1;
        // User wants hard decay to make progress feel earned. 
        // Decay scales exponentially with days missed: 2, 4, 6, 8...
        const decay = consecutiveDaysMissed * 2; 
        currentMomentum = Math.max(0, currentMomentum - decay);
      }
    }

    // Calculate Trend (compare today's momentum to 7 days ago)
    let last7Joules = 0;
    let prev7Joules = 0;
    
    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const fourteenDaysAgo = new Date(today);
    fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);

    tasks.forEach(t => {
      if (t.lifeAreaId === area.id && t.status === 'done' && t.completedAt) {
        const compDate = new Date(t.completedAt);
        const j = t.priority === 'high' ? 4 : t.priority === 'medium' ? 2 : 1;
        if (compDate >= sevenDaysAgo) last7Joules += j;
        else if (compDate >= fourteenDaysAgo && compDate < sevenDaysAgo) prev7Joules += j;
      }
    });

    let trend: 'up' | 'down' | 'flat' = 'flat';
    if (last7Joules > prev7Joules + 10) trend = 'up';
    else if (last7Joules < prev7Joules - 10) trend = 'down';

    let state: LifeAreaState = 'attention';
    if (currentMomentum >= 70) state = 'momentum';
    else if (currentMomentum <= 30) state = 'neglect';

    return {
      ...area,
      dynamicMomentum: Math.round(currentMomentum),
      dynamicState: state,
      trend,
    };
  });
}

export function useDynamicMomentum(): DynamicLifeArea[] {
  const { lifeAreas, tasks, projects, goals } = useAtlas();

  const dynamicAreas = useMemo(() => {
    return calculateDynamicMomentum(lifeAreas, tasks, projects, goals);
  }, [lifeAreas, tasks, projects, goals]);

  return dynamicAreas;
}
