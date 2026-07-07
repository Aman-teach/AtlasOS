import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type {
  Task, Project, Goal, Capture, Memory, FocusSession,
  JournalEntry, DailyPlan, ChatMessage, LifeArea, ExtractedTask, ExtractedMemory
} from '@/types/atlas';
import * as storage from '@/services/storage';
import { useAuth } from './AuthContext';

const API_BASE = `https://${process.env.EXPO_PUBLIC_DOMAIN ?? 'localhost'}/api/atlas`;

interface AtlasContextType {
  tasks: Task[];
  projects: Project[];
  goals: Goal[];
  captures: Capture[];
  memories: Memory[];
  lifeAreas: LifeArea[];
  chatMessages: ChatMessage[];
  focusSessions: FocusSession[];
  isLoading: boolean;
  addTask: (t: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Task>;
  updateTask: (id: string, updates: Partial<Task>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  completeTask: (id: string) => Promise<void>;
  addProject: (p: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Project>;
  addCapture: (c: Omit<Capture, 'id' | 'createdAt'>) => Promise<Capture>;
  understandCapture: (captureId: string, rawText: string) => Promise<void>;
  approveCapture: (captureId: string, tasks: ExtractedTask[], memories: ExtractedMemory[]) => Promise<void>;
  discardCapture: (captureId: string) => Promise<void>;
  addMemory: (m: Omit<Memory, 'id' | 'createdAt'>) => Promise<Memory>;
  saveJournalEntry: (entry: Omit<JournalEntry, 'id' | 'createdAt'>) => Promise<JournalEntry>;
  getJournalEntries: () => Promise<JournalEntry[]>;
  addFocusSession: (s: Omit<FocusSession, 'id'>) => Promise<FocusSession>;
  sendChatMessage: (content: string) => Promise<void>;
  clearChat: () => Promise<void>;
  fetchDailyBrief: () => Promise<string>;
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
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [focusSessions, setFocusSessions] = useState<FocusSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadAll = useCallback(async () => {
    if (!user) return;
    // Namespace all storage by user ID to prevent cross-user leakage
    storage.initStorage(user.$id);
    setIsLoading(true);
    try {
      const seeded = await storage.isSeeded();
      if (!seeded) {
        await storage.seedLifeAreas();
        await storage.markSeeded();
      }
      const [t, p, g, c, m, la, cm, fs] = await Promise.all([
        storage.getTasks(),
        storage.getProjects(),
        storage.getGoals(),
        storage.getCaptures(),
        storage.getMemories(),
        storage.getLifeAreas(),
        storage.getChatMessages(),
        storage.getFocusSessions(),
      ]);
      setTasks(t);
      setProjects(p);
      setGoals(g);
      setCaptures(c);
      setMemories(m);
      setLifeAreas(la);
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
      setMemories([]); setLifeAreas([]); setChatMessages([]); setFocusSessions([]);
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
    await storage.completeTask(id);
    const now = new Date().toISOString();
    setTasks(prev => prev.map(t => t.id === id ? { ...t, status: 'done', completedAt: now } : t));
    const task = tasks.find(t => t.id === id);
    if (task?.lifeAreaId) {
      setLifeAreas(prev => prev.map(la =>
        la.id === task.lifeAreaId ? { ...la, tasksDoneToday: la.tasksDoneToday + 1 } : la
      ));
    }
  };

  // ─── Projects ─────────────────────────────────────────────────
  const addProject = async (p: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>) => {
    const proj = await storage.addProject(p);
    setProjects(prev => [...prev, proj]);
    return proj;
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

  // ─── Focus sessions ───────────────────────────────────────────
  const addFocusSession = async (s: Omit<FocusSession, 'id'>) => {
    const session = await storage.addFocusSession(s);
    setFocusSessions(prev => [...prev, session]);
    return session;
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
      tasks, projects, goals, captures, memories, lifeAreas,
      chatMessages, focusSessions, isLoading,
      addTask, updateTask, deleteTask, completeTask,
      addProject,
      addCapture, understandCapture, approveCapture, discardCapture,
      addMemory,
      saveJournalEntry, getJournalEntries,
      addFocusSession,
      sendChatMessage, clearChat,
      fetchDailyBrief,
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
