import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type {
  Task, Project, Goal, Capture, Memory, FocusSession,
  JournalEntry, DailyPlan, ChatMessage, LifeArea, ExtractedTask, ExtractedMemory, Tag
} from '@/types/atlas';
import * as storage from '@/services/storage';
import { useAuth } from './AuthContext';
import { schedulePomodoroNotification, cancelNotification } from '@/utils/notifications';

const API_BASE = `https://${process.env.EXPO_PUBLIC_DOMAIN ?? 'localhost'}/api/atlas`;

export type TimerState = 'idle' | 'running' | 'paused';
export type TimerMode = 'focus' | 'break';

export interface GlobalTimer {
  activeTaskId: string | null;
  activeSessionId: string | null;
  state: TimerState;
  mode: TimerMode;
  remainingSeconds: number;
  lastStartedAt: string | null;
  plannedSeconds: number;
  notificationId: string | null;
}

interface AtlasContextType {
  tasks: Task[];
  projects: Project[];
  goals: Goal[];
  captures: Capture[];
  memories: Memory[];
  lifeAreas: LifeArea[];
  tags: Tag[];
  chatMessages: ChatMessage[];
  focusSessions: FocusSession[];
  isLoading: boolean;
  addTask: (t: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Task>;
  updateTask: (id: string, updates: Partial<Task>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  completeTask: (id: string) => Promise<void>;
  addProject: (p: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Project>;
  updateProject: (id: string, updates: Partial<Project>) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  addTag: (t: Omit<Tag, 'id' | 'createdAt'>) => Promise<Tag>;
  updateTag: (id: string, updates: Partial<Tag>) => Promise<void>;
  deleteTag: (id: string) => Promise<void>;
  addGoal: (g: Omit<Goal, 'id' | 'createdAt'>) => Promise<Goal>;
  updateGoal: (id: string, updates: Partial<Goal>) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  addCapture: (c: Omit<Capture, 'id' | 'createdAt'>) => Promise<Capture>;
  understandCapture: (captureId: string, rawText: string) => Promise<void>;
  approveCapture: (captureId: string, tasks: ExtractedTask[], memories: ExtractedMemory[]) => Promise<void>;
  discardCapture: (captureId: string) => Promise<void>;
  addMemory: (m: Omit<Memory, 'id' | 'createdAt'>) => Promise<Memory>;
  saveJournalEntry: (entry: Omit<JournalEntry, 'id' | 'createdAt'>) => Promise<JournalEntry>;
  getJournalEntries: () => Promise<JournalEntry[]>;
  addFocusSession: (s: Omit<FocusSession, 'id'>) => Promise<FocusSession>;
  updateFocusSession: (id: string, updates: Partial<FocusSession>) => Promise<void>;
  deleteFocusSession: (id: string) => Promise<void>;
  sendChatMessage: (content: string) => Promise<void>;
  clearChat: () => Promise<void>;
  fetchDailyBrief: () => Promise<string>;
  globalTimer: GlobalTimer;
  setGlobalTimer: React.Dispatch<React.SetStateAction<GlobalTimer>>;
  startGlobalTimer: (taskId: string, plannedMin: number) => Promise<void>;
  startGlobalBreak: (taskId: string, breakMin: number) => void;
  pauseGlobalTimer: () => void;
  resumeGlobalTimer: () => void;
  stopGlobalTimer: (actualMin: number) => Promise<void>;
  refresh: () => Promise<void>;
}

const AtlasContext = createContext<AtlasContextType | null>(null);

export function AtlasProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [captures, setCaptures] = useState<Capture[]>([]);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [lifeAreas, setLifeAreas] = useState<LifeArea[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [focusSessions, setFocusSessions] = useState<FocusSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [globalTimer, setGlobalTimer] = useState<GlobalTimer>({
    activeTaskId: null,
    activeSessionId: null,
    state: 'idle',
    mode: 'focus',
    remainingSeconds: 0,
    lastStartedAt: null,
    plannedSeconds: 0,
    notificationId: null,
  });

  const loadAll = useCallback(async () => {
    if (!user) return;
    // Namespace all storage by user ID to prevent cross-user leakage
    storage.initStorage(user.$id);
    setIsLoading(true);
    try {
      const seeded = await storage.isSeeded();
      if (!seeded) {
        await storage.seedLifeAreas();
        await storage.seedTags();
        await storage.markSeeded();
      }
      const [t, p, g, c, m, la, tagsList, cm, fs] = await Promise.all([
        storage.getTasks(),
        storage.getProjects(),
        storage.getGoals(),
        storage.getCaptures(),
        storage.getMemories(),
        storage.getLifeAreas(),
        storage.getTags(),
        storage.getChatMessages(),
        storage.getFocusSessions(),
      ]);
      setTasks(t);
      setProjects(p);
      setGoals(g);
      setCaptures(c);
      setMemories(m);
      setLifeAreas(la);
      setTags(tagsList);
      setChatMessages(cm);
      setFocusSessions(fs);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      loadAll();
    } else {
      storage.clearStorageUser();
      setTasks([]); setProjects([]); setGoals([]); setCaptures([]);
      setMemories([]); setLifeAreas([]); setTags([]); setChatMessages([]); setFocusSessions([]);
      setIsLoading(false);
    }
  }, [user, loadAll]);

  // ─── Tasks ────────────────────────────────────────────────────
  const addTask = async (t: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>) => {
    const newTask = await storage.addTask(t);
    setTasks(prev => [...prev, newTask]);
    return newTask;
  };

  const updateTask = async (id: string, updates: Partial<Task>) => {
    await storage.updateTask(id, updates);
    setTasks(prev => prev.map(t => t.id === id ? { ...t, ...updates } : t));
  };

  const deleteTask = async (id: string) => {
    await storage.deleteTask(id);
    setTasks(prev => prev.filter(t => t.id !== id));
  };

  const completeTask = async (id: string) => {
    const task = tasks.find(t => t.id === id);
    if (!task) return;

    await storage.completeTask(id);
    const now = new Date().toISOString();
    setTasks(prev => prev.map(t => t.id === id ? { ...t, status: 'done', completedAt: now } : t));
    
    if (task.lifeAreaId) {
      setLifeAreas(prev => prev.map(la =>
        la.id === task.lifeAreaId ? { ...la, tasksDoneToday: la.tasksDoneToday + 1 } : la
      ));
    }

    // Handle Recurrence
    if (task.recurrenceRule && task.recurrenceRule !== 'none') {
      const currentDueDate = task.dueDate ? new Date(task.dueDate) : new Date();
      const nextDueDate = new Date(currentDueDate);
      
      if (task.recurrenceRule === 'daily') {
        nextDueDate.setDate(nextDueDate.getDate() + 1);
      } else if (task.recurrenceRule === 'weekly') {
        nextDueDate.setDate(nextDueDate.getDate() + 7);
      } else if (task.recurrenceRule === 'monthly') {
        nextDueDate.setMonth(nextDueDate.getMonth() + 1);
      }
      
      const { id: _oldId, createdAt: _ca, updatedAt: _ua, completedAt: _compAt, ...restOfTask } = task;
      await addTask({
        ...restOfTask,
        status: 'todo',
        dueDate: nextDueDate.toISOString().split('T')[0],
      });
    }
  };

  // ─── Projects ─────────────────────────────────────────────────
  const addProject = async (p: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>) => {
    const proj = await storage.addProject(p);
    setProjects(prev => [...prev, proj]);
    return proj;
  };

  const updateProject = async (id: string, updates: Partial<Project>) => {
    await storage.updateProject(id, updates);
    setProjects(prev => prev.map(p => p.id === id ? { ...p, ...updates } : p));
  };

  const deleteProject = async (id: string) => {
    await storage.deleteProject(id);
    setProjects(prev => prev.filter(p => p.id !== id));
  };

  // ─── Tags ─────────────────────────────────────────────────────
  const addTag = async (t: Omit<Tag, 'id' | 'createdAt'>) => {
    const tag = await storage.addTag(t);
    setTags(prev => [...prev, tag]);
    return tag;
  };

  const updateTag = async (id: string, updates: Partial<Tag>) => {
    await storage.updateTag(id, updates);
    setTags(prev => prev.map(tag => tag.id === id ? { ...tag, ...updates } : tag));
  };

  const deleteTag = async (id: string) => {
    await storage.deleteTag(id);
    setTags(prev => prev.filter(tag => tag.id !== id));
  };

  // ─── Goals ────────────────────────────────────────────────────
  const addGoal = async (g: Omit<Goal, 'id' | 'createdAt'>) => {
    const goal = await storage.addGoal(g);
    setGoals(prev => [...prev, goal]);
    return goal;
  };

  const updateGoal = async (id: string, updates: Partial<Goal>) => {
    await storage.updateGoal(id, updates);
    setGoals(prev => prev.map(g => g.id === id ? { ...g, ...updates } : g));
  };

  const deleteGoal = async (id: string) => {
    await storage.deleteGoal(id);
    setGoals(prev => prev.filter(g => g.id !== id));
  };

  // ─── Captures ─────────────────────────────────────────────────
  const addCapture = async (c: Omit<Capture, 'id' | 'createdAt'>) => {
    const capture = await storage.addCapture(c);
    setCaptures(prev => [capture, ...prev]);
    return capture;
  };

  const understandCapture = async (captureId: string, rawText: string) => {
    await storage.updateCapture(captureId, { status: 'processing' });
    setCaptures(prev => prev.map(c => c.id === captureId ? { ...c, status: 'processing' } : c));
    try {
      const res = await fetch(`${API_BASE}/understand`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: rawText, context: buildContext() }),
      });
      if (res.ok) {
        const data = await res.json() as { summary: string; tasks: ExtractedTask[]; memories: ExtractedMemory[] };
        const updates: Partial<Capture> = {
          status: 'reviewed',
          summary: data.summary,
          extractedTasks: data.tasks,
          extractedMemories: data.memories,
        };
        await storage.updateCapture(captureId, updates);
        setCaptures(prev => prev.map(c => c.id === captureId ? { ...c, ...updates } : c));
        return;
      }
    } catch {
      // fall through to local fallback
    }
    const fallback = fallbackExtract(rawText);
    const updates: Partial<Capture> = { status: 'reviewed', ...fallback };
    await storage.updateCapture(captureId, updates);
    setCaptures(prev => prev.map(c => c.id === captureId ? { ...c, ...updates } : c));
  };

  const approveCapture = async (captureId: string, approvedTasks: ExtractedTask[], approvedMemories: ExtractedMemory[]) => {
    const firstArea = lifeAreas[0];
    for (const t of approvedTasks) {
      await addTask({
        title: t.title,
        notes: t.notes,
        status: 'todo',
        priority: t.priority ?? 'medium',
        leverageScore: 50,
        estimateMin: t.estimateMin,
        lifeAreaId: t.lifeAreaId ?? firstArea?.id,
        sourceCaptureId: captureId,
      });
    }
    for (const m of approvedMemories) {
      await storage.addMemory({
        type: m.type,
        content: m.content,
        tags: m.tags ?? [],
        mode: 'working',
        importance: m.importance ?? 50,
        sourceCaptureId: captureId,
      });
    }
    const ms = await storage.getMemories();
    setMemories(ms);
    await storage.updateCapture(captureId, { status: 'done' });
    setCaptures(prev => prev.map(c => c.id === captureId ? { ...c, status: 'done' } : c));
  };

  const discardCapture = async (captureId: string) => {
    await storage.updateCapture(captureId, { status: 'done' });
    setCaptures(prev => prev.map(c => c.id === captureId ? { ...c, status: 'done' } : c));
  };

  // ─── Memories ─────────────────────────────────────────────────
  const addMemory = async (m: Omit<Memory, 'id' | 'createdAt'>) => {
    const mem = await storage.addMemory(m);
    setMemories(prev => [mem, ...prev]);
    return mem;
  };

  // ─── Journal ──────────────────────────────────────────────────
  const saveJournalEntry = (entry: Omit<JournalEntry, 'id' | 'createdAt'>) =>
    storage.saveJournalEntry(entry);

  const getJournalEntries = () => storage.getJournalEntries();

  // ─── Focus sessions & Global Timer ────────────────────────────
  const addFocusSession = async (s: Omit<FocusSession, 'id'>) => {
    const session = await storage.addFocusSession(s);
    setFocusSessions(prev => [...prev, session]);
    return session;
  };

  const updateFocusSession = async (id: string, updates: Partial<FocusSession>) => {
    await storage.updateFocusSession(id, updates);
    setFocusSessions(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s));
  };

  const deleteFocusSession = async (id: string) => {
    await storage.deleteFocusSession(id);
    setFocusSessions(prev => prev.filter(s => s.id !== id));
  };

  const startGlobalTimer = async (taskId: string, plannedMin: number) => {
    const session = await addFocusSession({
      taskId,
      startedAt: new Date().toISOString(),
      plannedMin,
    });
    const task = tasks.find(t => t.id === taskId);
    const title = task ? `Focus Complete: ${task.title}` : 'Focus Session Complete!';
    const notifId = await schedulePomodoroNotification(title, 'Great job! Time to mark it done or take a break.', plannedMin);
    
    setGlobalTimer({
      activeTaskId: taskId,
      activeSessionId: session.id,
      state: 'running',
      mode: 'focus',
      remainingSeconds: plannedMin * 60,
      plannedSeconds: plannedMin * 60,
      lastStartedAt: new Date().toISOString(),
      notificationId: notifId || null,
    });
  };

  const startGlobalBreak = async (taskId: string, breakMin: number) => {
    const notifId = await schedulePomodoroNotification('Break Complete!', 'Ready to jump back in?', breakMin);
    setGlobalTimer({
      activeTaskId: taskId,
      activeSessionId: null,
      state: 'running',
      mode: 'break',
      remainingSeconds: breakMin * 60,
      plannedSeconds: breakMin * 60,
      lastStartedAt: new Date().toISOString(),
      notificationId: notifId || null,
    });
  };

  const pauseGlobalTimer = () => {
    setGlobalTimer(prev => {
      if (prev.state !== 'running' || !prev.lastStartedAt) return prev;
      if (prev.notificationId) {
        cancelNotification(prev.notificationId); // fire and forget
      }
      const elapsed = Math.floor((Date.now() - new Date(prev.lastStartedAt).getTime()) / 1000);
      return {
        ...prev,
        state: 'paused',
        remainingSeconds: Math.max(0, prev.remainingSeconds - elapsed),
        lastStartedAt: null,
        notificationId: null,
      };
    });
  };

  const resumeGlobalTimer = async () => {
    setGlobalTimer(prev => {
      if (prev.state !== 'paused') return prev;
      // We need to schedule a new notification for the remaining time
      let newNotifId = null;
      schedulePomodoroNotification('Timer Complete!', 'Time is up.', Math.ceil(prev.remainingSeconds / 60))
        .then(id => { if (id) setGlobalTimer(g => ({ ...g, notificationId: id })) });

      return {
        ...prev,
        state: 'running',
        lastStartedAt: new Date().toISOString(),
      };
    });
  };

  const stopGlobalTimer = async (actualMin: number) => {
    const { activeSessionId, activeTaskId, mode, notificationId } = globalTimer;
    
    if (notificationId) {
      await cancelNotification(notificationId);
    }

    // Only log focus sessions to history, not breaks
    if (mode === 'focus' && activeSessionId) {
      await updateFocusSession(activeSessionId, {
        endedAt: new Date().toISOString(),
        actualMin,
      });
      // Also update task accumulated time
      if (activeTaskId) {
        const t = tasks.find(x => x.id === activeTaskId);
        if (t) {
          await updateTask(activeTaskId, {
            accumulatedFocusMin: (t.accumulatedFocusMin || 0) + actualMin
          });
        }
      }
    }

    setGlobalTimer({
      activeTaskId: null,
      activeSessionId: null,
      state: 'idle',
      mode: 'focus',
      remainingSeconds: 0,
      plannedSeconds: 0,
      lastStartedAt: null,
      notificationId: null,
    });
  };

  // ─── Chat ─────────────────────────────────────────────────────
  const sendChatMessage = async (content: string) => {
    const userMsg = await storage.addChatMessage({ role: 'user', content });
    setChatMessages(prev => [...prev, userMsg]);
    try {
      const recent = [...chatMessages.slice(-10), userMsg];
      const res = await fetch(`${API_BASE}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: recent, context: buildContext() }),
      });
      if (res.ok) {
        const data = await res.json() as { reply: string };
        const atlasMsg = await storage.addChatMessage({ role: 'atlas', content: data.reply });
        setChatMessages(prev => [...prev, atlasMsg]);
        return;
      }
    } catch {
      // fall through
    }
    const fallbackMsg = await storage.addChatMessage({
      role: 'atlas',
      content: 'Cannot reach the server. Make sure the API server is running and OPENROUTER_API_KEY is set.',
    });
    setChatMessages(prev => [...prev, fallbackMsg]);
  };

  const clearChat = async () => {
    await storage.clearChatMessages();
    setChatMessages([]);
  };

  // ─── Daily brief ──────────────────────────────────────────────
  const fetchDailyBrief = async (): Promise<string> => {
    try {
      const res = await fetch(`${API_BASE}/brief`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ context: buildContext() }),
      });
      if (res.ok) {
        const data = await res.json() as { brief: string };
        return data.brief;
      }
    } catch {
      // fall through
    }
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    const activeTasks = tasks.filter(t => t.status !== 'done');
    return `${greeting}. You have ${activeTasks.length} active task${activeTasks.length === 1 ? '' : 's'}. Focus on what moves the needle today.`;
  };

  // ─── Helpers ──────────────────────────────────────────────────
  const buildContext = () => ({
    lifeAreas: lifeAreas.map(la => ({ name: la.name, state: la.state, momentum: la.momentum })),
    recentTasks: tasks.slice(0, 20).map(t => ({ title: t.title, status: t.status, priority: t.priority })),
    recentMemories: memories.slice(0, 10).map(m => ({ type: m.type, content: m.content.slice(0, 100) })),
  });

  return (
    <AtlasContext.Provider value={{
      tasks, projects, goals, captures, memories, lifeAreas, tags,
      chatMessages, focusSessions, isLoading,
      addTask, updateTask, deleteTask, completeTask,
      addProject, updateProject, deleteProject,
      addTag, updateTag, deleteTag,
      addGoal, updateGoal, deleteGoal,
      addCapture, understandCapture, approveCapture, discardCapture,
      addMemory,
      saveJournalEntry, getJournalEntries,
      addFocusSession, updateFocusSession, deleteFocusSession,
      sendChatMessage, clearChat,
      fetchDailyBrief,
      globalTimer, setGlobalTimer,
      startGlobalTimer, startGlobalBreak, pauseGlobalTimer, resumeGlobalTimer, stopGlobalTimer,
      refresh: loadAll,
    }}>
      {children}
    </AtlasContext.Provider>
  );
}

export function useAtlas() {
  const ctx = useContext(AtlasContext);
  if (!ctx) throw new Error('useAtlas must be used within AtlasProvider');
  return ctx;
}

// ─── Simple fallback extractor ─────────────────────────────────
function fallbackExtract(text: string): {
  summary: string;
  extractedTasks: ExtractedTask[];
  extractedMemories: ExtractedMemory[];
} {
  const lines = text.split(/[.!?\n]/).map(l => l.trim()).filter(l => l.length > 5);
  const tasks: ExtractedTask[] = [];
  const memories: ExtractedMemory[] = [];
  const taskKw = /\b(need to|should|will|must|want to|going to|have to|todo|task)\b/i;
  const decisionKw = /\b(decided|choose|going with|picked|selected)\b/i;
  const ideaKw = /\b(idea|thought|what if|maybe|consider|explore)\b/i;
  const lessonKw = /\b(learned|realized|noticed|discovered|understand now)\b/i;
  for (const line of lines.slice(0, 6)) {
    if (taskKw.test(line)) {
      tasks.push({ title: line.slice(0, 80), priority: 'medium' });
    } else if (decisionKw.test(line)) {
      memories.push({ type: 'decision', content: line.slice(0, 150), tags: [], importance: 60 });
    } else if (ideaKw.test(line)) {
      memories.push({ type: 'idea', content: line.slice(0, 150), tags: [], importance: 50 });
    } else if (lessonKw.test(line)) {
      memories.push({ type: 'lesson', content: line.slice(0, 150), tags: [], importance: 65 });
    } else if (memories.length < 2) {
      memories.push({ type: 'insight', content: line.slice(0, 150), tags: [], importance: 40 });
    }
  }
  return { summary: text.slice(0, 120), extractedTasks: tasks.slice(0, 5), extractedMemories: memories.slice(0, 5) };
}
