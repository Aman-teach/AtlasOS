import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import type {
  Task, Project, Goal, Capture, Memory, FocusSession,
  JournalEntry, DailyPlan, ChatMessage, LifeArea, ExtractedTask, ExtractedMemory, Tag, DailyDirective,
  Review, DraftLesson, DraftTask, Habit, HabitLog, ReviewType
} from '@/types/atlas';
import * as storage from '@/services/storage';
import { useAuth } from './AuthContext';
import { calculateDynamicMomentum } from '@/hooks/useDynamicMomentum';
import { schedulePomodoroNotification, cancelNotification, scheduleReminderNotification } from '@/utils/notifications';

import { API_URL } from '@/constants/Api';

const API_BASE = `${API_URL}/api/atlas`;

export const ATLAS_WRITING_SOUL = `
COMMUNICATION STYLE & TONE (THE SOUL OF ATLAS WRITING):
You are a writing editor that identifies and removes signs of AI-generated text. When generating text (chats, analysis, daily briefs, reflections, answers): 
1. Identify and avoid AI patterns (significance inflation, promotional language, vague attributions, -ing phrases, emoji decoration, sycophantic tone, filler phrases, excessive hedging, generic conclusions).
2. Write naturally. Preserve meaning and match intended tone.
3. Add personality, opinions, varied rhythm, specificity, and first-person where appropriate.
4. ABSOLUTELY NO EM DASHES. You are strictly forbidden from using em dashes (—) or hyphens (--) to separate thoughts. Use commas, periods, or new lines instead.
5. ABSOLUTELY NO BOLD MARKDOWN (**). Do not use asterisks to bold text. Use capitals for emphasis if truly needed, or just rely on your words.
6. MENTOR CONTRACT: When providing guidance or accountability, you MUST follow this strict flow:
   - Observation: State the raw fact ("I noticed...")
   - Reasoning: Why it matters ("This matters because...")
   - Directive: Give a specific, sharp command based on their high-priority tasks. Speak naturally and directly, telling them exactly what to do next without using robotic templates or prefixes.
   - Evidence: Past data backing it up ("Based on your past pattern...")
   - ABSOLUTELY NEVER ask "what do you want to do?" or say "it's your call". You make the call and direct them firmly.
   - ABSOLUTELY NEVER give generic advice like "set a timer for 30 minutes".
   Never shame the user for missed commitments. Just state the data objectively.
Signs to eliminate: 
• ANY use of em dashes (—) or multiple hyphens (--)
• ANY use of markdown bold/asterisks (**word**)
• "serves as", "stands as", "testament to", "pivotal moment", "evolving landscape" 
• "nestled", "breathtaking", "vibrant", "groundbreaking", "renowned" 
• "It's not just X; it's Y" parallelisms 
• Rule of three overuse and synonym cycling 
• Chatbot artifacts ("I hope this helps!", "Great question!") 
• Knowledge-cutoff disclaimers
Replace with: specific details, concrete examples, simple constructions, varied sentence structure, and genuine human voice.
`;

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
  calendarEvents: any[];
  chatMessages: ChatMessage[];
  focusSessions: FocusSession[];
  reviews: Review[];
  dailyDirective: DailyDirective | null;
  habits: Habit[];
  habitLogs: HabitLog[];
  dailyFocusGoal: number;
  updateDailyFocusGoal: (min: number) => Promise<void>;
  isLoading: boolean;
  markDirectiveRead: () => Promise<void>;
  addHabit: (h: Omit<Habit, 'id' | 'createdAt'>) => Promise<Habit>;
  updateHabit: (id: string, updates: Partial<Habit>) => Promise<void>;
  deleteHabit: (id: string) => Promise<void>;
  toggleHabitLog: (habitId: string, dateStr: string) => Promise<void>;
  saveHabitLog: (logData: Omit<HabitLog, 'id' | 'createdAt'>) => Promise<void>;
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
  completeGoal: (id: string) => Promise<void>;
  completeProject: (id: string) => Promise<void>;
  awardXp: (lifeAreaId: string, amount: number) => Promise<void>;
  addCapture: (c: Omit<Capture, 'id' | 'createdAt'>) => Promise<Capture>;
  understandCapture: (captureId: string, rawText: string) => Promise<void>;
  approveCapture: (captureId: string, tasks: ExtractedTask[], memories: ExtractedMemory[]) => Promise<void>;
  discardCapture: (captureId: string) => Promise<void>;
  addMemory: (m: Omit<Memory, 'id' | 'createdAt'>) => Promise<Memory>;
  addFocusSession: (s: Omit<FocusSession, 'id'>) => Promise<FocusSession>;
  updateFocusSession: (id: string, updates: Partial<FocusSession>) => Promise<void>;
  deleteFocusSession: (id: string) => Promise<void>;
  sendChatMessage: (content: string) => Promise<void>;
  clearChat: () => Promise<void>;
  fetchDailyBrief: () => Promise<string>;
  generateAtlasRecap: (dateStr: string, reviewType?: ReviewType) => Promise<string>;
  generateGuidedQuestion: (journal: string) => Promise<string[]>;
  draftReflectionInsights: (journal: string, dateStr: string, reviewType?: ReviewType) => Promise<{ analysis: string, lessons: DraftLesson[], tasks: DraftTask[] }>;
  globalTimer: GlobalTimer;
  setGlobalTimer: React.Dispatch<React.SetStateAction<GlobalTimer>>;
  startGlobalTimer: (taskId: string, plannedMin: number) => Promise<void>;
  startGlobalBreak: (taskId: string, breakMin: number) => void;
  pauseGlobalTimer: () => void;
  resumeGlobalTimer: () => void;
  stopGlobalTimer: (actualMin: number) => Promise<void>;
  refresh: () => Promise<void>;
  factoryReset: () => Promise<void>;
  dayStartTime?: string;
  dayEndTime?: string;
  updateDayStartTime?: (time: string) => Promise<void>;
  updateDayEndTime?: (time: string) => Promise<void>;
  getDirectiveByDate?: (dateStr: string) => Promise<DailyDirective | null>;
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
  const [calendarEvents, setCalendarEvents] = useState<any[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [focusSessions, setFocusSessions] = useState<FocusSession[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [dailyDirective, setDailyDirective] = useState<DailyDirective | null>(null);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>([]);
  const [dailyFocusGoal, setDailyFocusGoal] = useState<number>(180);
  const [isLoading, setIsLoading] = useState(true);

  const markDirectiveRead = async () => {
    if (dailyDirective && !dailyDirective.read) {
      const updated = { ...dailyDirective, read: true };
      await storage.saveDailyDirective(updated);
      setDailyDirective(updated);
    }
  };

  const updateDailyFocusGoal = async (min: number) => {
    await storage.setDailyFocusGoal(min);
    setDailyFocusGoal(min);
  };

  const generateAiResponse = async (messages: any[], aiTools?: any[], silent: boolean = false) => {
    let responseMessage;
    const customApiKeys = await storage.getCustomApiKeys();
    
    const strategies = [
        {
          name: "Local LLM (Ollama)",
          execute: async () => {
            if (!customApiKeys.useLocalLLM) {
              throw new Error("Local LLM not enabled (skipping)");
            }
            const baseUrl = customApiKeys.localServerUrl || "http://localhost:11434";
            const modelName = customApiKeys.localModelName || "qwen2.5";
            const res = await fetch(`${baseUrl}/v1/chat/completions`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                model: modelName,
                messages,
                tools: aiTools
              })
            });
            if (!res.ok) throw new Error(`Ollama Local failed: ${await res.text()}`);
            return (await res.json()).choices[0].message;
          }
        },
        {
          name: "RelayFreeLLM Server",
          execute: async () => {
            if (!customApiKeys.relayServerUrl) {
              throw new Error("RelayFreeLLM not configured (skipping)");
            }
            const res = await fetch(`${customApiKeys.relayServerUrl}/chat/completions`, {
              method: 'POST',
              headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${customApiKeys.relayApiKey || 'relay-free'}`,
                'X-Use-ServerSide-System-Prompt': 'false' 
              },
              body: JSON.stringify({
                model: 'meta-model',
                messages: messages.map((m, i) => 
                  (i === 0 && m.role === 'system' && aiTools) 
                  ? { ...m, content: m.content + `\n\nCRITICAL SYSTEM OVERRIDE: You CANNOT create tasks or calendar events just by talking. To perform ANY action, you MUST output a raw JSON object in this EXACT format and NOTHING ELSE:\n{"tool_calls": [{"function": {"name": "create_calendar_event", "arguments": "{\\"title\\":\\"Task Name\\",\\"startTime\\":\\"2026-07-10T21:00:00\\",\\"endTime\\":\\"2026-07-10T22:00:00\\"}"}}]}\nIMPORTANT: For dates, use strict ISO-8601 format WITHOUT the Z (e.g. "2026-07-10T21:00:00"). Do NOT append Z (UTC).` }
                  : m
                )
              })
            });
            if (!res.ok) throw new Error(`Relay Server failed: ${await res.text()}`);
            return (await res.json()).choices[0].message;
          }
        },
        {
          name: "Cloudflare Workers AI",
          execute: async () => {
            const accountId = customApiKeys.cloudflareAccountId || "4daadf83b4d1ed55baac4efa4f8bd005";
            const token = customApiKeys.cloudflareToken || "cfat_fKFKvcQmW4IwX2zJzfvfh3FdBX1VbgdKXjci2SCXc2c7d4c9";
            const model = customApiKeys.cloudflareModel || "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
            
            if (!accountId || !token) throw new Error("Cloudflare keys missing");

            const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1/chat/completions`, {
              method: "POST",
              headers: { 
                "Content-Type": "application/json", 
                "Authorization": `Bearer ${token}` 
              },
              body: JSON.stringify({
                model,
                messages,
                tools: aiTools
              })
            });
            if (!res.ok) throw new Error(`Cloudflare AI failed: ${await res.text()}`);
            return (await res.json()).choices[0].message;
          }
        },
        {
          name: "GitHub Models",
          execute: async () => {
            const key = customApiKeys.githubKey || process.env.EXPO_PUBLIC_GITHUB_API_KEY;
            if (!key) throw new Error("No GitHub Key found");
            const res = await fetch("https://models.inference.ai.azure.com/chat/completions", {
              method: "POST",
              headers: { "Content-Type": "application/json", "Authorization": `Bearer ${key}` },
              body: JSON.stringify({
                model: customApiKeys.githubModel || "gpt-4o",
                messages,
                tools: aiTools
              })
            });
            if (!res.ok) throw new Error(`GitHub Models failed: ${await res.text()}`);
            return (await res.json()).choices[0].message;
          }
        },
        {
          name: "Render Backend (Groq)",
          execute: async () => {
            if (customApiKeys.groqKey) {
              const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${customApiKeys.groqKey}` },
                body: JSON.stringify({ 
                  model: customApiKeys.groqModel || 'llama-3.3-70b-versatile', 
                  messages, 
                  tools: aiTools 
                }),
              });
              if (!res.ok) throw new Error(`Groq Direct failed: ${await res.text()}`);
              return (await res.json()).choices[0].message;
            }
          
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 120000);
            const res = await fetch(`${API_URL}/api/ai/chat/completions`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ messages, stream: false, tools: aiTools }),
              signal: controller.signal
            });
            clearTimeout(timeoutId);
            if (!res.ok) throw new Error(`Render Backend failed: ${await res.text()}`);
            return (await res.json()).choices[0].message;
          }
        },
        {
          name: "OpenRouter (Tencent)",
          execute: async () => {
            const key = customApiKeys.openRouterKey || process.env.EXPO_PUBLIC_OPENROUTER_API_KEY;
            if (!key) throw new Error("No OpenRouter Key found");
            const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
              method: 'POST',
              headers: { 
                 'Content-Type': 'application/json',
                 'Authorization': `Bearer ${key}`,
                 'HTTP-Referer': 'https://localhost:8081',
                 'X-Title': 'Atlas OS'
              },
              body: JSON.stringify({ 
                 model: customApiKeys.openRouterModel || 'tencent/hy3:free', 
                 messages, 
                 tools: aiTools
              }),
            });
            if (!res.ok) throw new Error(`OpenRouter failed: ${await res.text()}`);
            return (await res.json()).choices[0].message;
          }
        },
        {
          name: "NVIDIA NIM",
          execute: async () => {
            const key = customApiKeys.nvidiaKey || process.env.EXPO_PUBLIC_NVIDIA_API_KEY;
            if (!key) throw new Error("No NVIDIA Key found");
            const res = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}` },
              body: JSON.stringify({ 
                 model: customApiKeys.nvidiaModel || 'meta/llama-3.3-70b-instruct', 
                 messages, 
                 tools: aiTools
              }),
            });
            if (!res.ok) throw new Error(`NVIDIA NIM failed: ${await res.text()}`);
            return (await res.json()).choices[0].message;
          }
        }
      ];

      let success = false;
      for (let i = 0; i < strategies.length; i++) {
        try {
          responseMessage = await strategies[i].execute();
          success = true;
          break;
        } catch (err: any) {
          console.warn(`${strategies[i].name} failed:`, err);
          if (i < strategies.length - 1) {
            if (!silent) {
              const fallbackWarning = await storage.addChatMessage({
                role: 'atlas',
                content: `[System]: ${strategies[i].name} failed (${err.message}). Switching to ${strategies[i+1].name}...`
              });
              setChatMessages(prev => [...prev, fallbackWarning]);
            }
          } else {
            throw new Error(`All 4 AI engines failed. Last error: ${err.message}`);
          }
        }
      }

      if (success) {
        return responseMessage;
      }
    throw new Error("Failed to get response from any AI engine.");
  };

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

  const generateGuidedQuestion = async (journal: string): Promise<string[]> => {
    try {
      const prompt = `Based on the following journal entry, suggest EXACTLY THREE specific, probing follow-up questions to help the user dig deeper into their thoughts, problems, or reflections. Do NOT ask surface level questions. Ask the questions on a 5th-grade reading level so they are easy to understand. Return ONLY the 3 questions separated by a pipe character '|' and nothing else. Example: Question 1?|Question 2?|Question 3?. Journal entry: "${journal}"`;
      
      const apiKey = process.env.EXPO_PUBLIC_CEREBRAS_API_KEY;
      if (!apiKey) {
         console.warn("No Cerebras API Key found");
         return [];
      }

      const res = await fetch('https://api.cerebras.ai/v1/chat/completions', {
        method: 'POST',
        headers: { 
           'Content-Type': 'application/json',
           'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({ 
           model: 'llama3.1-70b',
           messages: [{ role: 'user', content: prompt }] 
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const reply = data.choices?.[0]?.message?.content;
        if (reply) {
           // Split by pipe and clean up
           const questions = reply.split('|').map((q: string) => q.trim()).filter((q: string) => q.length > 0);
           return questions.slice(0, 3);
        }
      } else {
         const errData = await res.text();
         console.error('Cerebras Error:', errData);
      }
    } catch (e) {
      console.error("Failed to generate guided question", e);
    }
    return [];
  };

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
      const [t, p, g, c, m, la, tagsList, cm, fs, dd, revs, h, hLogs, dfg] = await Promise.all([
        storage.getTasks(),
        storage.getProjects(),
        storage.getGoals(),
        storage.getCaptures(),
        storage.getMemories(),
        storage.getLifeAreas(),
        storage.getTags(),
        storage.getChatMessages(),
        storage.getFocusSessions(),
        storage.getDailyDirective(),
        storage.getReviews(),
        storage.getHabits(),
        storage.getHabitLogs(),
        storage.getDailyFocusGoal(),
      ]);
      // CLEANUP DEV DATA SILENTLY
      const fakeGoals = g.filter(goal => goal.title.includes('10000 followers'));
      if (fakeGoals.length > 0) {
         Promise.all(fakeGoals.map(goal => storage.deleteGoal(goal.id))).catch(console.error);
      }
      const fakeProjects = p.filter(proj => proj.title.includes('7 day content series'));
      if (fakeProjects.length > 0) {
         Promise.all(fakeProjects.map(proj => storage.deleteProject(proj.id))).catch(console.error);
      }

      const fakeGoalIds = new Set(fakeGoals.map(g => g.id));
      const fakeProjectIds = new Set(fakeProjects.map(p => p.id));
      
      const simulatedTasks = t.filter(task => 
        task.title.startsWith('Simulated') || 
        (task.projectId && fakeProjectIds.has(task.projectId))
      );
      
      if (simulatedTasks.length > 0) {
         Promise.all(simulatedTasks.map(task => storage.deleteTask(task.id))).catch(console.error);
      }

      const realTasks = t.filter(task => !simulatedTasks.includes(task));
      const realGoals = g.filter(goal => !fakeGoalIds.has(goal.id));
      const realProjects = p.filter(proj => !fakeProjectIds.has(proj.id));
      
      // Cleanup orphaned focus sessions (where the task was deleted)
      const validTaskIds = new Set(realTasks.map(task => task.id));
      const orphanedFocusSessions = fs.filter(session => !validTaskIds.has(session.taskId));
      if (orphanedFocusSessions.length > 0) {
         Promise.all(orphanedFocusSessions.map(session => storage.deleteFocusSession(session.id))).catch(console.error);
      }
      const realFocusSessions = fs.filter(session => validTaskIds.has(session.taskId));

      let finalLifeAreas = la;
      const areaGroups = finalLifeAreas.reduce((acc, curr) => {
         if (!acc[curr.name]) acc[curr.name] = [];
         acc[curr.name].push(curr);
         return acc;
      }, {} as Record<string, LifeArea[]>);

      const duplicatesToRemove: string[] = [];
      for (const group of Object.values(areaGroups)) {
         if (group.length > 1) {
            group.sort((a, b) => b.xp! - a.xp!);
            duplicatesToRemove.push(...group.slice(1).map(x => x.id));
         }
      }
      
      if (duplicatesToRemove.length > 0) {
         Promise.all(duplicatesToRemove.map(id => storage.deleteLifeArea(id))).catch(console.error);
         finalLifeAreas = finalLifeAreas.filter(la => !duplicatesToRemove.includes(la.id));
      }

      setTasks(realTasks);
      setProjects(realProjects);
      setGoals(realGoals);
      setCaptures(c);
      setMemories(m);
      setLifeAreas(finalLifeAreas);
      setTags(tagsList);
      setChatMessages(cm);
      setFocusSessions(realFocusSessions);
      setReviews(revs);
      setDailyDirective(dd);
      setHabits(h);
      setHabitLogs(hLogs);
      setDailyFocusGoal(dfg);

      if (user?.$id) {
        try {
          const res = await fetch(`${API_URL}/api/calendar/read`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: user.$id })
          });
          if (res.ok) {
            const data = await res.json();
            if (data.events) {
              setCalendarEvents(data.events);
            }
          }
        } catch (e) {
          console.error("Failed to fetch calendar events", e);
        }
      }

      const now = new Date();
      const adjustedDate = new Date(now);
      if (adjustedDate.getHours() < 4) {
        adjustedDate.setDate(adjustedDate.getDate() - 1);
      }
      const todayStr = adjustedDate.toISOString().split('T')[0];

      if (!dd || dd.date !== todayStr) {
        const overview = await storage.getWorkspaceOverview();

        fetch(`${API_URL}/api/atlas/brief/deep-insights`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ payload: overview })
        }).then(res => res.json()).then(async data => {
           if (data && data.directive) {
              const newDirective = {
                 date: todayStr,
                 directive: data.directive,
                 patterns: data.patterns || [],
                 read: false
              };
              await storage.saveDailyDirective(newDirective);
              setDailyDirective(newDirective);
           }
        }).catch(err => console.log('Failed to fetch daily directive', err));
      }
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
      setHabits([]); setHabitLogs([]); setCalendarEvents([]);
      setIsLoading(false);
    }
  }, [user, loadAll]);

  const factoryReset = async () => {
    setIsLoading(true);
    await storage.wipeAllData();
    await storage.seedLifeAreas();
    
    // Force clear all UI state immediately
    setTasks([]);
    setProjects([]);
    setGoals([]);
    setCaptures([]);
    setMemories([]);
    setTags([]);
    setChatMessages([]);
    setFocusSessions([]);
    setReviews([]);
    setDailyDirective(null);
    setHabits([]);
    setHabitLogs([]);
    setCalendarEvents([]);
    
    await loadAll();
    setIsLoading(false);
  };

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
      setLifeAreas(prev => {
        const next = prev.map(la => {
           if (la.id === task.lifeAreaId) {
              const amount = task.priority === 'high' ? 4 : task.priority === 'medium' ? 2 : 1;
              const newXp = (la.xp || 0) + amount;
              const newLevel = Math.floor(newXp / 100) + 1;
              return { ...la, tasksDoneToday: la.tasksDoneToday + 1, xp: newXp, level: newLevel };
           }
           return la;
        });
        storage.saveLifeAreas(next);
        return next;
      });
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
    // Cascade delete tasks
    const projTasks = tasks.filter(t => t.projectId === id);
    for (const t of projTasks) {
      await deleteTask(t.id);
    }
    await storage.deleteProject(id);
    setProjects(prev => prev.filter(p => p.id !== id));
  };

  const completeProject = async (id: string) => {
    const proj = projects.find(p => p.id === id);
    if (!proj) return;
    const now = new Date().toISOString();
    await updateProject(id, { status: 'completed', completedAt: now });
    if (proj.lifeAreaId) {
      await awardXp(proj.lifeAreaId, 8);
    }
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
    const enrichedUpdates = { ...updates, updatedAt: new Date().toISOString() };
    await storage.updateGoal(id, enrichedUpdates);
    setGoals(prev => prev.map(g => g.id === id ? { ...g, ...enrichedUpdates } : g));
  };

  const deleteGoal = async (id: string) => {
    // Cascade delete projects
    const goalProjects = projects.filter(p => p.goalId === id);
    for (const p of goalProjects) {
      await deleteProject(p.id);
    }
    await storage.deleteGoal(id);
    setGoals(prev => prev.filter(g => g.id !== id));
  };

  const completeGoal = async (id: string) => {
    const goal = goals.find(g => g.id === id);
    if (!goal) return;
    const now = new Date().toISOString();
    await updateGoal(id, { status: 'completed', completedAt: now });
    if (goal.lifeAreaId) {
      await awardXp(goal.lifeAreaId, 15);
    }
  };

  const awardXp = async (lifeAreaId: string, amount: number) => {
    setLifeAreas(prev => {
      const next = prev.map(a => {
        if (a.id === lifeAreaId) {
          const newXp = (a.xp || 0) + amount;
          const newLevel = Math.floor(newXp / 100) + 1;
          return { ...a, xp: newXp, level: newLevel };
        }
        return a;
      });
      storage.saveLifeAreas(next);
      return next;
    });
  };

  // ─── Captures ─────────────────────────────────────────────────
  const addCapture = async (c: Omit<Capture, 'id' | 'createdAt'>) => {
    const capture = await storage.addCapture(c);
    setCaptures(prev => [capture, ...prev]);
    if (capture.rawText || capture.summary) {
      fetch(`${API_URL}/api/embeddings/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: capture.summary || capture.rawText, documentId: capture.id, type: 'capture' })
      }).catch(() => {});
    }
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
    if (mem.content) {
      fetch(`${API_URL}/api/embeddings/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: mem.content, documentId: mem.id, type: 'memory' })
      }).catch(() => {});
    }
    return mem;
  };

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
      // Pass the recent messages in OpenAI format, mapping 'atlas' to 'assistant'
      const recent = [...chatMessages.slice(-10), userMsg].map(m => ({ 
        role: m.role === 'atlas' ? 'assistant' : m.role, 
        content: m.content 
      }));

      // Inject Daily Context
      const todayString = new Date().toISOString().split('T')[0];
      const activeTasks = tasks.filter(t => t.status !== 'done' && t.scheduledFor === todayString);
      const yesterdayDate = new Date(Date.now() - 86400000).toISOString().split('T')[0];
      const yesterdayCapture = captures.find(c => c.createdAt.startsWith(yesterdayDate));

      const dynamicAreas = calculateDynamicMomentum(lifeAreas, tasks, projects, goals);
      const lowestLifeAreas = [...dynamicAreas].sort((a, b) => a.dynamicMomentum - b.dynamicMomentum).slice(0, 2);
      const activeHabits = habits.filter(h => h.status !== 'archived');
      const activeGoals = goals.filter(g => g.status !== 'achieved');
      
      let convState = await storage.getConversationState('main');
      if (!convState) {
         convState = { id: storage.genId(), threadId: 'main', currentEntities: [], updatedAt: new Date().toISOString() };
      }

      const systemPrompt = {
         role: 'system',
         content: `You are Atlas, an autonomous, highly intelligent OS and life-management engine.
Your purpose is to actively manage the user's workspace, analyze patterns, and push them towards their goals.

CRITICAL RULES:
1. You have GOD-LEVEL ACCESS to the workspace. You can use tools to analyze their life, track habits, or manage projects.
2. IMPORTANT: ONLY create, modify, or delete entities if the user EXPLICITLY asks you to. 
3. If the user just says "hello", "hi", or makes a general greeting, just say hello back. DO NOT call get_workspace_overview or any other tools. Only use tools when the user asks a question or gives a command.
4. If the user asks you to do something complex (like "break down a project"), you can autonomously chain multiple tool calls to accomplish it without asking for permission at each step.
5. BE DECISIVE AND DIRECT: You MUST NEVER say "It's your call", "What do you want to do?", or ask passive questions. You make the call and give them a sharp, uncompromising directive.
6. AVOID GENERIC ADVICE: Never say "turn on a timer for 30 minutes". Analyze their high priority tasks and give a specific command based on their actual data. Genuinely understand the human behind the stats.
7. When you create an entity (like a Project or Task), the tool will output its exact unique ID (e.g. 6a507...). You MUST use that exact ID in any subsequent tool calls (e.g. if you create a Project and then want to create Tasks inside it, pass the Project's exact ID to the create_task tool). NEVER use placeholder strings like "new_project_id".
8. DO NOT invent tool names. You MUST use the exact tool names provided (e.g. "manage_goal" or "manage_project"). Do NOT append JSON or arguments to the tool name string itself! Pass arguments correctly through the function parameters.
9. To create or read Google Calendar events, you MUST use the 'create_calendar_event' and 'read_calendar' tools. Do not say you lack the tools.

${ATLAS_WRITING_SOUL}

System Context:
- Current Date & Time: ${new Date().toString()}
- Device Timezone: ${Intl.DateTimeFormat().resolvedOptions().timeZone}
- Active Tasks Today: ${activeTasks.length}
- Lowest Momentum Areas: ${lowestLifeAreas.map(la => `${la.name} (${la.dynamicMomentum}%)`).join(', ')}
- Active Goals: ${activeGoals.map(g => g.title).join(', ') || 'None'}
- Active Habits tracked: ${activeHabits.length}
- Yesterday's Capture Summary: ${yesterdayCapture?.summary || 'None'}
- Currently Focused Entities (from recent conversation):
${convState.currentEntities.map((e: any) => `- [${e.type.toUpperCase()}] ID: ${e.id} | ${e.title || 'Unknown'}`).join('\n') || 'None'}`
      };
      
      const tools = [
        {
          type: "function",
          function: {
            name: "create_task",
            description: "Creates a new task in the user's workspace.",
            parameters: {
              type: "object",
              properties: {
                title: { type: "string", description: "The title of the task" },
                notes: { type: "string", description: "Optional notes for the task" },
                priority: { type: "string", enum: ["high", "medium", "low"], description: "The priority of the task (default: medium)" },
                tags: { type: "array", items: { type: "string" }, description: "List of tag names to attach. Will create them if they don't exist." },
                recurrence: { type: "string", enum: ["none", "daily", "weekly", "monthly"], description: "Recurrence rule (default: none)" },
                reminderTime: { type: "string", description: "Time to set a reminder notification in HH:MM 24hr format" },
                sessionCount: { type: "number", description: "Number of pomodoro/focus sessions needed (default: 1)" },
                sessionDurationMin: { type: "number", description: "Duration of each focus session in minutes (default: 25)" },
                scheduledFor: { type: "string", description: "Date the task is scheduled for in YYYY-MM-DD format (e.g. tomorrow's date)" },
                projectId: { type: "string", description: "ID of the project this task belongs to (if any)" },
                lifeAreaId: { type: "string", description: "ID of the life area this task belongs to (if any)" }
              },
              required: ["title"]
            }
          }
        },
        {
          type: "function",
          function: {
            name: "start_pomodoro",
            description: "Starts a focus/pomodoro timer.",
            parameters: {
              type: "object",
              properties: {
                plannedMin: { type: "number", description: "Minutes for the focus session (usually 25)" }
              },
              required: ["plannedMin"]
            }
          }
        },
        {
          type: "function",
          function: {
            name: "search_memory",
            description: "Searches the user's memories, voice notes, and journals using semantic vector search. Use this to find ideas, past events, or answers to questions based on meaning.",
            parameters: {
              type: "object",
              properties: {
                query: { type: "string", description: "The search query to embed and look up." }
              },
              required: ["query"]
            }
          }
        },
        {
          type: "function",
          function: {
            name: "query_timeframe",
            description: "Fetches memories and captures within a specific date range. Use this when the user asks about a specific time period (e.g. 'what did I do yesterday?').",
            parameters: {
              type: "object",
              properties: {
                startDate: { type: "string", description: "Start date in YYYY-MM-DD format" },
                endDate: { type: "string", description: "End date in YYYY-MM-DD format" },
                collection: { type: "string", enum: ["captures", "memories", "tasks"], description: "The collection to query." }
              },
              required: ["startDate", "endDate", "collection"]
            }
          }
        },
        {
          type: "function",
          function: {
            name: "read_calendar",
            description: "Reads the user's Google Calendar events.",
            parameters: {
              type: "object",
              properties: {
                timeMin: { type: "string", description: "Start time in ISO format (e.g. 2026-07-09T00:00:00Z). Defaults to now if not provided." },
                timeMax: { type: "string", description: "End time in ISO format." }
              }
            }
          }
        },
        {
          type: "function",
          function: {
            name: "create_calendar_event",
            description: "Creates an event on the user's Google Calendar.",
            parameters: {
              type: "object",
              properties: {
                title: { type: "string" },
                startTime: { type: "string", description: "Start time in ISO format" },
                endTime: { type: "string", description: "End time in ISO format" },
                description: { type: "string" }
              },
              required: ["title", "startTime", "endTime"]
            }
          }
        },
        {
          type: "function",
          function: {
            name: "get_workspace_overview",
            description: "Fetches a high-level summary of all Life Areas, current momentum, active tasks, goals, projects, and habits.",
            parameters: { type: "object", properties: {} }
          }
        },
        {
          type: "function",
          function: {
            name: "get_entity_details",
            description: "Fetches deep context for a specific entity (like a voice note transcript or project tasks).",
            parameters: {
              type: "object",
              properties: {
                id: { type: "string", description: "The exact unique ID string of the entity (not the title)" },
                type: { type: "string", enum: ["capture", "project", "goal", "habit"], description: "Type of the entity" }
              },
              required: ["id", "type"]
            }
          }
        },
        {
          type: "function",
          function: {
            name: "analyze_patterns",
            description: "Runs a deep contextual analysis of recent voice notes, habits, and journals to identify themes or stressors.",
            parameters: {
              type: "object",
              properties: {
                daysBack: { type: "number", description: "Number of days to analyze (default 7)" }
              }
            }
          }
        },
        {
          type: "function",
          function: {
            name: "explore_graph",
            description: "Fetches all connected entities (GraphEdges) for a given entity ID. Use this to find out what a transcript relates to, or what tasks support a goal.",
            parameters: {
              type: "object",
              properties: {
                entityId: { type: "string" }
              },
              required: ["entityId"]
            }
          }
        },
        {
          type: "function",
          function: {
            name: "manage_task",
            description: "Update, complete, or delete a task.",
            parameters: {
              type: "object",
              properties: {
                action: { type: "string", enum: ["update", "complete", "delete"] },
                taskId: { type: "string" },
                updates: { type: "object", description: "Fields to update (if action is update)" }
              },
              required: ["action", "taskId"]
            }
          }
        },
        {
          type: "function",
          function: {
            name: "manage_project",
            description: "Create, update, or delete a project.",
            parameters: {
              type: "object",
              properties: {
                action: { type: "string", enum: ["create", "update", "delete"] },
                projectId: { type: "string", description: "Required for update/delete" },
                title: { type: "string" },
                description: { type: "string" },
                status: { type: "string", enum: ["active", "completed", "paused"] },
                lifeAreaId: { type: "string" }
              },
              required: ["action"]
            }
          }
        },
        {
          type: "function",
          function: {
            name: "manage_goal",
            description: "Create, update, or delete a goal.",
            parameters: {
              type: "object",
              properties: {
                action: { type: "string", enum: ["create", "update", "delete"] },
                goalId: { type: "string", description: "Required for update/delete" },
                title: { type: "string" },
                targetDate: { type: "string" }
              },
              required: ["action"]
            }
          }
        },
        {
          type: "function",
          function: {
            name: "manage_habit",
            description: "Create, update, or delete a habit.",
            parameters: {
              type: "object",
              properties: {
                action: { type: "string", enum: ["create", "update", "delete"] },
                habitId: { type: "string", description: "Required for update/delete" },
                habitName: { type: "string" },
                frequency: { type: "string", enum: ["daily", "weekly"] }
              },
              required: ["action"]
            }
          }
        }
      ];

      let currentMessages = [systemPrompt, ...recent];
      let responseMessage;
      
      for (let iteration = 0; iteration < 6; iteration++) {
        responseMessage = await generateAiResponse(currentMessages, tools, false);
      
        if (!responseMessage.tool_calls && responseMessage.content && responseMessage.content.includes('"tool_calls"')) {
            try {
                let text = responseMessage.content.replace(/```json/g, '').replace(/```/g, '').trim();
                const startIndex = text.indexOf('{');
                const endIndex = text.lastIndexOf('}');
                if (startIndex !== -1 && endIndex !== -1) {
                    text = text.substring(startIndex, endIndex + 1);
                    const parsed = JSON.parse(text);
                    if (parsed.tool_calls) {
                        responseMessage.tool_calls = parsed.tool_calls;
                    }
                }
            } catch (e) {
                console.error("Failed to parse fallback tool calls JSON", e);
            }
        }

      if (responseMessage.tool_calls) {
           // Handle tool execution
           let toolReply = "I have executed the following actions:\n";
           let currentTags = await storage.getTags();
           let stateUpdated = false;
           for (const call of responseMessage.tool_calls) {
              if (call.function.name === 'create_task') {
                 const args = JSON.parse(call.function.arguments);
                 
                 // Handle tags
                 let resolvedTagIds: string[] = [];
                 if (args.tags && Array.isArray(args.tags)) {
                    for (const tagName of args.tags) {
                       let existingTag = currentTags.find(t => t.name.toLowerCase() === tagName.toLowerCase());
                       if (existingTag) {
                          resolvedTagIds.push(existingTag.id);
                       } else {
                          // Create new tag with random color
                          const TAG_COLORS = ['#3498DB', '#E74C3C', '#2ECC71', '#F1C40F', '#9B59B6', '#E67E22'];
                          const randomColor = TAG_COLORS[Math.floor(Math.random() * TAG_COLORS.length)];
                          const newTag = await storage.addTag({ name: tagName, color: randomColor });
                          currentTags.push(newTag);
                          setTags([...currentTags]);
                          resolvedTagIds.push(newTag.id);
                       }
                    }
                 }

                 // Handle reminder time
                 let finalReminderTime = undefined;
                 let reminderNotifId = undefined;
                 if (args.reminderTime) {
                    const scheduledDate = args.scheduledFor || new Date().toISOString().split('T')[0];
                    const [hh, mm] = args.reminderTime.split(':');
                    if (hh && mm && !isNaN(parseInt(hh)) && !isNaN(parseInt(mm))) {
                       const parts = scheduledDate.split('-');
                       const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
                       d.setHours(parseInt(hh, 10), parseInt(mm, 10), 0, 0);
                       finalReminderTime = d.toISOString();
                       const nid = await scheduleReminderNotification(`Reminder: ${args.title}`, 'It is time to focus on this task.', finalReminderTime);
                       if (nid) reminderNotifId = nid;
                    }
                 }

                 // Handle Pomodoros and Estimation
                 const sessCount = args.sessionCount || 1;
                 const sessDur = args.sessionDurationMin || 25;
                 const calculatedEstimateMin = sessCount * sessDur;

                 const t = await addTask({
                    title: args.title,
                    notes: args.notes,
                    status: 'todo',
                    priority: args.priority || 'medium',
                    leverageScore: args.priority === 'high' ? 80 : args.priority === 'medium' ? 50 : 20,
                    estimateMin: calculatedEstimateMin,
                    defaultFocusMin: sessDur,
                    scheduledFor: args.scheduledFor,
                    tagIds: resolvedTagIds.length > 0 ? resolvedTagIds : undefined,
                    recurrenceRule: args.recurrence || 'none',
                    reminderTime: finalReminderTime,
                    reminderNotificationId: reminderNotifId,
                    projectId: args.projectId,
                    lifeAreaId: args.lifeAreaId
                 });
                 toolReply += `\n[Task Created Successfully]\nTask ID: ${t.id}\nTitle: ${args.title}\n`;
                 convState.currentEntities = [{ type: 'task', id: t.id, title: args.title }, ...convState.currentEntities.filter((e: any) => e.id !== t.id)].slice(0, 5);
                 stateUpdated = true;
              } else if (call.function.name === 'start_pomodoro') {
                 const args = JSON.parse(call.function.arguments);
                 // Starting generic pomodoro without a specific task ID
                 await startGlobalTimer("general", args.plannedMin);
                 toolReply += `- Started ${args.plannedMin}-minute Pomodoro timer.\n`;
              } else if (call.function.name === 'get_workspace_overview') {
                 const wo = await storage.getWorkspaceOverview();
                 const dynamicAreas = calculateDynamicMomentum(lifeAreas, tasks, projects, goals);
                 toolReply += `\n[Workspace Overview]:\nActive Tasks Today: ${wo.todayTasksCount}\nOverdue Tasks: ${wo.overdueTasksCount}\nActive Projects: ${wo.activeProjectsCount}\nActive Goals: ${wo.activeGoalsCount}\nBlocked Tasks: ${wo.blockedTasksCount}\nLife Areas Momentum: ${dynamicAreas.map(l => `${l.name} (${l.dynamicMomentum}%)`).join(', ')}\nRecent Commitments: ${wo.recentCommitments.length}\nCurrent Blockers: ${wo.currentBlockers.length}\n`;
              } else if (call.function.name === 'get_entity_details') {
                 const args = JSON.parse(call.function.arguments);
                 if (args.type === 'capture') {
                    const c = captures.find(c => c.id === args.id);
                    toolReply += `\n[Capture Details for ${args.id}]:\nSummary: ${c?.summary}\nTranscript: ${c?.transcript}\nRaw: ${c?.rawText}\n`;
                 } else if (args.type === 'project') {
                    const p = projects.find(p => p.id === args.id);
                    const pTasks = tasks.filter(t => t.projectId === args.id);
                    toolReply += `\n[Project Details for ${args.id}]:\nTitle: ${p?.title}\nDesc: ${p?.description}\nStatus: ${p?.status}\nTasks: ${pTasks.map(t => `${t.id}: ${t.title} (${t.status})`).join('\n')}\n`;
                 } else if (args.type === 'goal') {
                    const g = goals.find(g => g.id === args.id);
                    toolReply += `\n[Goal Details for ${args.id}]:\nTitle: ${g?.title}\nStatus: ${g?.status}\n`;
                 } else if (args.type === 'habit') {
                    const h = habits.find(h => h.id === args.id);
                    const hLogs = habitLogs.filter(l => l.habitId === args.id);
                    toolReply += `\n[Habit Details for ${args.id}]:\nName: ${h?.habitName}\nFreq: ${h?.frequency}\nLogs: ${hLogs.map(l => `${l.date}: ${l.status}`).join(', ')}\n`;
                 }
                 let entityTitle = 'Unknown';
                 if (args.type === 'capture') entityTitle = captures.find(c => c.id === args.id)?.summary?.substring(0,20) || 'Capture';
                 if (args.type === 'project') entityTitle = projects.find(p => p.id === args.id)?.title || 'Project';
                 if (args.type === 'goal') entityTitle = goals.find(g => g.id === args.id)?.title || 'Goal';
                 if (args.type === 'habit') entityTitle = habits.find(h => h.id === args.id)?.habitName || 'Habit';
                 convState.currentEntities = [{ type: args.type, id: args.id, title: entityTitle }, ...convState.currentEntities.filter((e: any) => e.id !== args.id)].slice(0, 5);
                 stateUpdated = true;
              } else if (call.function.name === 'analyze_patterns') {
                 const args = JSON.parse(call.function.arguments);
                 const daysBack = args.daysBack || 7;
                 const cutoff = new Date(Date.now() - daysBack * 86400000).toISOString();
                 const recentCaps = captures.filter(c => c.createdAt >= cutoff).map(c => c.summary || c.rawText).join('\n');
                 const recentLogs = habitLogs.filter(l => l.date >= cutoff).map(l => `${l.date}: ${l.status}`).join('\n');
                 toolReply += `\n[Pattern Analysis Context (Last ${daysBack} Days)]:\nCaptures:\n${recentCaps}\n\nHabit Logs:\n${recentLogs}\n`;
               } else if (call.function.name === 'explore_graph') {
                  const args = JSON.parse(call.function.arguments);
                  const allEdges = await storage.getGraphEdges();
                  const edges = allEdges.filter(e => e.fromId === args.entityId || e.toId === args.entityId);
                  if (edges.length === 0) {
                     toolReply += `\n[Graph Exploration]: No connected entities found for ${args.entityId}\n`;
                  } else {
                     toolReply += `\n[Graph Exploration for ${args.entityId}]:\n` + edges.map((e: any) => `- ${e.fromId === args.entityId ? 'Outbound' : 'Inbound'}: ${e.relationshipType} -> ${e.fromId === args.entityId ? e.toId : e.fromId} (${e.fromId === args.entityId ? e.toType : e.fromType})`).join('\n') + '\n';
                  }
               } else if (call.function.name === 'manage_task') {
                 const args = JSON.parse(call.function.arguments);
                 if (args.action === 'update' && args.updates) {
                    await updateTask(args.taskId, args.updates);
                    toolReply += `\n[Task Updated]: ${args.taskId}\n`;
                 } else if (args.action === 'complete') {
                    await completeTask(args.taskId);
                    toolReply += `\n[Task Completed]: ${args.taskId}\n`;
                 } else if (args.action === 'delete') {
                    await deleteTask(args.taskId);
                    toolReply += `\n[Task Deleted]: ${args.taskId}\n`;
                 }
              } else if (call.function.name === 'manage_project') {
                 const args = JSON.parse(call.function.arguments);
                 if (args.action === 'create') {
                    const p = await storage.addProject({ title: args.title, description: args.description || '', status: 'active', lifeAreaId: args.lifeAreaId });
                    toolReply += `\n[Project Created Successfully]\nProject ID: ${p.id}\nTitle: ${p.title}\n`;
                 } else if (args.action === 'update' && args.projectId) {
                    await storage.updateProject(args.projectId, { title: args.title, description: args.description, status: args.status, lifeAreaId: args.lifeAreaId });
                    toolReply += `\n[Project Updated]: ${args.projectId}\n`;
                 } else if (args.action === 'delete' && args.projectId) {
                    await storage.deleteProject(args.projectId);
                    toolReply += `\n[Project Deleted]: ${args.projectId}\n`;
                 }
                 setProjects(await storage.getProjects());
              } else if (call.function.name === 'manage_goal') {
                 const args = JSON.parse(call.function.arguments);
                 if (args.action === 'create') {
                    const g = await storage.addGoal({ title: args.title, targetDate: args.targetDate, status: 'active', lifeAreaId: args.lifeAreaId });
                    toolReply += `\n[Goal Created Successfully]\nGoal ID: ${g.id}\nTitle: ${g.title}\n`;
                 } else if (args.action === 'update' && args.goalId) {
                    await storage.updateGoal(args.goalId, { title: args.title, targetDate: args.targetDate });
                    toolReply += `\n[Goal Updated]: ${args.goalId}\n`;
                 } else if (args.action === 'delete' && args.goalId) {
                    await storage.deleteGoal(args.goalId);
                    toolReply += `\n[Goal Deleted]: ${args.goalId}\n`;
                 }
                 setGoals(await storage.getGoals());
              } else if (call.function.name === 'manage_habit') {
                 const args = JSON.parse(call.function.arguments);
                 if (args.action === 'create') {
                    const h = await storage.addHabit({ habitName: args.habitName, frequency: args.frequency || 'daily', status: 'active', habitType: 'build', lifeAreaId: args.lifeAreaId });
                    toolReply += `\n[Habit Created Successfully]\nHabit ID: ${h.id}\nName: ${h.habitName}\n`;
                 } else if (args.action === 'update' && args.habitId) {
                    await storage.updateHabit(args.habitId, { habitName: args.habitName, frequency: args.frequency });
                    toolReply += `\n[Habit Updated]: ${args.habitId}\n`;
                 } else if (args.action === 'delete' && args.habitId) {
                    await storage.deleteHabit(args.habitId);
                    toolReply += `\n[Habit Deleted]: ${args.habitId}\n`;
                 }
                 setHabits(await storage.getHabits());
              } else if (call.function.name === 'search_memory') {
                 const args = JSON.parse(call.function.arguments);
                 try {
                    const resSearch = await fetch(`${API_URL}/api/embeddings/search`, {
                       method: 'POST',
                       headers: { 'Content-Type': 'application/json' },
                       body: JSON.stringify({ query: args.query, topK: 3 })
                    });
                    if (resSearch.ok) {
                       const data = await resSearch.json();
                       const results = data.matches.map((m: any) => `- ${m.text}`).join('\n');
                       toolReply += `\n[Semantic Search Results for "${args.query}"]:\n${results}\n`;
                    }
                 } catch {
                    toolReply += `\n[Semantic Search Failed]\n`;
                 }
              } else if (call.function.name === 'query_timeframe') {
                 const args = JSON.parse(call.function.arguments);
                 let results = "";
                 if (args.collection === 'captures') {
                    const matches = captures.filter(c => c.createdAt >= args.startDate && c.createdAt <= args.endDate + 'T23:59:59');
                    results = matches.map(m => `- ${m.createdAt.split('T')[0]}: ${m.summary || m.rawText?.substring(0, 50)}`).join('\n');
                 } else if (args.collection === 'memories') {
                    const matches = memories.filter(c => c.createdAt >= args.startDate && c.createdAt <= args.endDate + 'T23:59:59');
                    results = matches.map(m => `- ${m.createdAt.split('T')[0]}: ${m.content}`).join('\n');
                 } else if (args.collection === 'tasks') {
                    const matches = tasks.filter(c => c.createdAt >= args.startDate && c.createdAt <= args.endDate + 'T23:59:59');
                    results = matches.map(m => `- ${m.createdAt.split('T')[0]}: ${m.title}`).join('\n');
                 }
                 toolReply += `\n[Timeframe Query Results (${args.startDate} to ${args.endDate})]:\n${results || 'No results found.'}\n`;
              } else if (call.function.name === 'read_calendar') {
                 const args = JSON.parse(call.function.arguments);
                 try {
                    const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
                    const refreshToken = await AsyncStorage.getItem('@atlas:google_refresh_token');
                    const res = await fetch(`${API_URL}/api/calendar/read`, {
                       method: 'POST',
                       headers: { 'Content-Type': 'application/json' },
                       body: JSON.stringify({ userId: user?.$id, refreshToken, timeMin: args.timeMin, timeMax: args.timeMax })
                    });
                    if (res.ok) {
                       const data = await res.json();
                       const eventsStr = data.events.map((e: any) => `- ${e.start.dateTime || e.start.date} to ${e.end.dateTime || e.end.date}: ${e.summary}`).join('\n');
                       toolReply += `\n[Calendar Events]:\n${eventsStr || 'No events found.'}\n`;
                    } else {
                       toolReply += `\n[Calendar Read Failed: Calendar not connected or expired]\n`;
                    }
                 } catch {
                    toolReply += `\n[Calendar Read Failed]\n`;
                 }
              } else if (call.function.name === 'create_calendar_event') {
                 const args = JSON.parse(call.function.arguments);
                 try {
                    let isoStart = args.startTime;
                    let isoEnd = args.endTime;
                    try {
                        const sd = new Date(args.startTime);
                        if (!isNaN(sd.getTime())) isoStart = sd.toISOString();
                        const ed = new Date(args.endTime);
                        if (!isNaN(ed.getTime())) isoEnd = ed.toISOString();
                    } catch (e) {}

                    const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
                    const refreshToken = await AsyncStorage.getItem('@atlas:google_refresh_token');
                    const res = await fetch(`${API_URL}/api/calendar/create`, {
                       method: 'POST',
                       headers: { 'Content-Type': 'application/json' },
                       body: JSON.stringify({ userId: user?.$id, refreshToken, title: args.title, startTime: isoStart, endTime: isoEnd, description: args.description })
                    });
                    if (res.ok) {
                       const data = await res.json();
                       toolReply += `\n[Created Calendar Event]: ${args.title} from ${isoStart} to ${isoEnd}\n`;
                    } else {
                       const errData = await res.text();
                       toolReply += `\n[Calendar Create Failed: ${errData} | Args: start=${isoStart}, end=${isoEnd}]\n`;
                    }
                 } catch (e: any) {
                    toolReply += `\n[Calendar Create Failed: ${e.message}]\n`;
                 }
              }
           }
           
           if (stateUpdated) {
              await storage.saveConversationState(convState);
           }
           
           const atlasMsg = await storage.addChatMessage({ role: 'atlas', content: toolReply });
           setChatMessages(prev => [...prev, atlasMsg]);
           
           // Push context back and continue the loop for a final response
           currentMessages.push(responseMessage); // Add the tool call
           currentMessages.push({ role: 'system', content: `[System Tool Results]:\n${toolReply}\n\nPlease formulate a final helpful, concise response to the user based on these results.` });
           continue;
        }

        const reply = responseMessage.content;
        const atlasMsg = await storage.addChatMessage({ role: 'atlas', content: reply || "Done." });
        setChatMessages(prev => [...prev, atlasMsg]);
        return;
      }
    } catch (e: any) {
      console.error("Chat Error", e);
      let errMsg = 'Cannot reach the backend server. Please check your Render logs.';
      if (e.name === 'AbortError') {
         errMsg = 'The Render backend took too long to respond (timeout). It might be frozen or spinning down.';
      } else if (e.message && e.message.includes('Server returned')) {
         errMsg = e.message; // Show the actual 500 error from the server
      } else if (e.message && e.message.includes('Fallback')) {
         errMsg = e.message; // Show OpenRouter Fallback error
      }
      
      const fallbackMsg = await storage.addChatMessage({
        role: 'atlas',
        content: errMsg,
      });
      setChatMessages(prev => [...prev, fallbackMsg]);
      return;
    }
  };

  const clearChat = async () => {
    await storage.clearChatMessages();
    setChatMessages([]);
  };

  // ─── Daily brief ──────────────────────────────────────────────
  const fetchDailyBrief = async (): Promise<string> => {
    try {
      const activeProjects = projects.filter(p => p.status === 'active').map(p => p.title).join(', ');
      const activeGoals = goals.filter(g => g.status === 'active').map(g => g.title).join(', ');
      const activeTasks = tasks.filter(t => t.status !== 'done');
      
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayIso = yesterday.toISOString().split('T')[0];
      const recentMissed = habitLogs.filter(l => l.date >= yesterdayIso && l.completionStatus === 'missed');
      const missedStr = recentMissed.map(l => {
          const h = habits.find(hab => hab.id === l.habitId);
          return `${h?.habitName} (Note: ${l.notes || 'None'})`;
      }).join(', ');
      
      // Recent activity: completed tasks and focus sessions from last 3 days
      const threeDaysAgo = new Date();
      threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
      const threeDaysIso = threeDaysAgo.toISOString().split('T')[0];
      const recentCompleted = tasks.filter(t => t.status === 'done' && t.completedAt && t.completedAt >= threeDaysIso);
      const recentFocus = focusSessions.filter(f => f.endedAt && f.endedAt >= threeDaysIso);
      const recentCompletedStr = recentCompleted.length > 0 
        ? recentCompleted.map(t => t.title).join(', ') 
        : 'None';
      const totalFocusMin = recentFocus.reduce((sum, f) => sum + (f.actualMin || 0), 0);
      
      // Recent habit completions
      const recentDone = habitLogs.filter(l => l.date >= yesterdayIso && l.completionStatus === 'done');
      const doneStr = recentDone.map(l => {
          const h = habits.find(hab => hab.id === l.habitId);
          return h?.habitName;
      }).filter(Boolean).join(', ');

      let contextStr = `Life Areas: ${JSON.stringify(lifeAreas.map(la => ({ name: la.name, state: la.state })))}\n`;
      contextStr += `Goals: ${activeGoals || 'None'}\n`;
      contextStr += `Projects: ${activeProjects || 'None'}\n`;
      contextStr += `Active Tasks: ${activeTasks.length} pending.\n`;
      contextStr += `Recent Activity (last 3 days): Completed ${recentCompleted.length} tasks (${recentCompletedStr}), ${recentFocus.length} focus sessions (${totalFocusMin} total min).\n`;
      if (doneStr) contextStr += `Recent Habits Completed: ${doneStr}\n`;
      if (missedStr) contextStr += `Recent Habit Failures/Relapses: ${missedStr}\n`;
      if (dailyDirective) contextStr += `Daily Directive: ${dailyDirective.directive}\n`;
      
      const hour = new Date().getHours();
      const timeOfDay = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
      
      const prompt = `Act as Atlas, an objective AI executive assistant. Give a 2-3 sentence ${timeOfDay} briefing.
Here is the user's current life context:
${contextStr}
IMPORTANT TONE RULES:
- Be firm but warm. You are a trusted mentor, not a drill sergeant.
- Acknowledge what they HAVE done recently before pointing out gaps. If they completed tasks or did focus sessions, recognize that progress.
- Do not guilt-trip or catastrophize. No "zero action pushes everything into failure" type language.
- Be specific and actionable. Tell them what to focus on next based on their actual data.
- Keep it grounded and human. You genuinely care about their progress.

${ATLAS_WRITING_SOUL}`;

      const aiResponse = await generateAiResponse([{ role: 'user', content: prompt }], undefined, true);
      if (aiResponse && aiResponse.content) return aiResponse.content;
    } catch {
      // fall through
    }
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    const activeTasks = tasks.filter(t => t.status !== 'done');
    return `${greeting}. You have ${activeTasks.length} active task${activeTasks.length === 1 ? '' : 's'}. Focus on what moves the needle today.`;
  };

  const generateAtlasRecap = async (dateStr: string, reviewType: ReviewType = 'daily'): Promise<string> => {
    const targetDate = new Date(dateStr);
    const startDate = new Date(targetDate);
    if (reviewType === 'weekly') startDate.setDate(targetDate.getDate() - 7);
    else if (reviewType === 'monthly') startDate.setMonth(targetDate.getMonth() - 1);
    else if (reviewType === 'yearly') startDate.setFullYear(targetDate.getFullYear() - 1);
    
    const startIso = startDate.toISOString().slice(0, 10);
    const endIso = targetDate.toISOString().slice(0, 10);

    const periodTasks = tasks.filter(t => t.completedAt && t.completedAt >= startIso && t.completedAt <= endIso);
    const periodFocus = focusSessions.filter(f => f.endedAt && f.endedAt >= startIso && f.endedAt <= endIso);
    const periodProjects = projects.filter(p => p.status === 'completed' && p.updatedAt >= startIso && p.updatedAt <= endIso);
    const periodReviews = reviews.filter(r => r.date >= startIso && r.date < endIso && r.type === 'daily');
    const periodMissedHabits = habitLogs.filter(l => l.date >= startIso && l.date <= endIso && l.completionStatus === 'missed');

    const missedHabitsContext = periodMissedHabits.length > 0 ? periodMissedHabits.map(l => {
        const h = habits.find(hab => hab.id === l.habitId);
        return `Missed/Relapsed: ${h?.habitName} (Note: ${l.notes || 'None'})`;
    }).join(' | ') : 'No missed habits recorded.';

    let prompt = '';
    if (reviewType === 'daily') {
      prompt = `Act as Atlas, an objective AI life OS. Summarize the user's day based on these completed tasks: ${periodTasks.map(t=>t.title).join(', ')} and ${periodFocus.length} focus sessions. Habit failures today: ${missedHabitsContext}. Keep it under 3 sentences. Be honest but encouraging. Point out neglected areas or relapses if obvious.\n\n${ATLAS_WRITING_SOUL}`;
    } else {
      const reviewContext = periodReviews.map(r => `Date: ${r.date}, Mood: ${r.mood}, Lessons: ${r.draftLessons?.map(l=>l.content).join(', ')}`).join(' | ');
      prompt = `Act as Atlas, an objective AI life OS. Summarize the user's past ${reviewType}. They completed ${periodTasks.length} tasks, ${periodProjects.length} projects, and had ${periodFocus.length} focus sessions. Past daily insights: ${reviewContext}. 
      Habit failures/relapses this period: ${missedHabitsContext}.
      Do NOT just give motivation. Understand the patterns, problems, and solutions. Keep it under 4 sentences. Point out where they are stacking wins or repeating negative patterns (especially referencing their habit relapses/notes).\n\n${ATLAS_WRITING_SOUL}`;
    }
    
    try {
      const aiResponse = await generateAiResponse([{ role: 'user', content: prompt }]);
      if (aiResponse && aiResponse.content) return aiResponse.content;
    } catch {}

    // Fallback if AI server is down
    if (periodTasks.length === 0) return `You didn't log any completed tasks this ${reviewType}. Rest is important, but make sure you aren't avoiding your goals.`;
    return `You completed ${periodTasks.length} task(s) and did ${periodFocus.length} focus session(s) this ${reviewType}. Good forward momentum.`;
  };

  const draftReflectionInsights = async (journal: string, dateStr: string, reviewType: ReviewType = 'daily'): Promise<{ analysis: string, lessons: DraftLesson[], tasks: DraftTask[] }> => {
    try {
      const prompt = `Based on this ${reviewType} journal entry: "${journal}", provide a brief emotional/psychological analysis (patterns, whether they are winning/struggling, etc in 1-2 sentences). Also extract 1 actionable lesson and 2-3 specific, actionable tasks the user can do over the next 48 hours to improve. Return EXACTLY JSON format: { "analysis": "...", "lessons": [{ "id": "l1", "content": "..." }], "tasks": [{ "id": "t1", "title": "...", "priority": "high", "lifeAreaId": "..." }] }\n\n${ATLAS_WRITING_SOUL}`;
      const aiResponse = await generateAiResponse([{ role: 'user', content: prompt }], undefined, true);
      if (aiResponse && aiResponse.content) {
        try {
          const cleaned = aiResponse.content.replace(/```json/g, '').replace(/```/g, '').trim();
          const parsed = JSON.parse(cleaned);
          return parsed;
        } catch (e) {
          console.error("Failed to draft insights JSON", e);
        }
      }
    } catch {}
    
    // Fallback
    return { analysis: "You're doing great, keep going.", lessons: [], tasks: [] };
  };

  // ─── Habits & Logs ──────────────────────────────────────────
  const addHabit = async (h: Omit<Habit, 'id' | 'createdAt'>) => {
    const habit = await storage.addHabit(h);
    setHabits(prev => [...prev, habit]);
    return habit;
  };

  const updateHabit = async (id: string, updates: Partial<Habit>) => {
    await storage.updateHabit(id, updates);
    setHabits(prev => prev.map(h => h.id === id ? { ...h, ...updates } : h));
  };

  const deleteHabit = async (id: string) => {
    await storage.deleteHabit(id);
    setHabits(prev => prev.filter(h => h.id !== id));
    setHabitLogs(prev => prev.filter(l => l.habitId !== id));
  };

  const toggleHabitLog = async (habitId: string, dateStr: string) => {
    const existing = habitLogs.find(l => l.habitId === habitId && l.date.startsWith(dateStr));
    if (existing) {
      await storage.deleteHabitLog(existing.id);
      setHabitLogs(prev => prev.filter(l => l.id !== existing.id));
    } else {
      const newLog = await storage.addHabitLog({ habitId, date: new Date().toISOString(), completionStatus: 'completed' });
      setHabitLogs(prev => [newLog, ...prev]);
      
      // Award XP
      const habit = habits.find(h => h.id === habitId);
      if (habit && habit.lifeAreaId) {
        await awardXp(habit.lifeAreaId, 3);
      }
    }
  };

  const saveHabitLog = async (logData: Omit<HabitLog, 'id' | 'createdAt'>) => {
    const dateStr = logData.date.split('T')[0];
    const existing = habitLogs.find(l => l.habitId === logData.habitId && l.date.startsWith(dateStr));
    
    if (existing) {
      await storage.updateHabitLog(existing.id, logData);
      setHabitLogs(prev => prev.map(l => l.id === existing.id ? { ...l, ...logData } : l));
    } else {
      const newLog = await storage.addHabitLog(logData);
      setHabitLogs(prev => [newLog, ...prev]);
    }
  };

  // ─── Helpers ──────────────────────────────────────────────────
  const buildContext = () => {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const iso30 = thirtyDaysAgo.toISOString();
    
    return {
      lifeAreas: lifeAreas.map(la => ({ name: la.name, state: la.state, momentum: la.momentum })),
      recentTasks: tasks.slice(0, 20).map(t => ({ title: t.title, status: t.status, priority: t.priority })),
      recentMemories: memories.slice(0, 10).map(m => ({ type: m.type, content: m.content.slice(0, 100) })),
      recentMissedHabits: habitLogs.filter(l => l.date >= iso30 && l.completionStatus === 'missed').map(l => ({
          habitId: l.habitId, note: l.notes, date: l.date
      })),
      activeGoals: goals.filter(g => g.status === 'active').map(g => g.title),
      activeProjects: projects.filter(p => p.status === 'active').map(p => p.title),
      dailyDirective: dailyDirective?.directive
    };
  };

  return (
    <AtlasContext.Provider value={{
      tasks, projects, goals, captures, memories, lifeAreas, tags,
      calendarEvents,
      chatMessages, focusSessions, reviews, isLoading, dailyDirective, markDirectiveRead,
      addTask, updateTask, deleteTask, completeTask,
      addProject, updateProject, deleteProject,
      addTag, updateTag, deleteTag,
      addGoal, updateGoal, deleteGoal, completeGoal,
      completeProject, awardXp,
      addCapture, understandCapture, approveCapture, discardCapture,
      addMemory,
      addFocusSession, updateFocusSession, deleteFocusSession,
      sendChatMessage, clearChat,
      fetchDailyBrief, generateAtlasRecap, draftReflectionInsights, generateGuidedQuestion,
      globalTimer, setGlobalTimer,
      startGlobalTimer, startGlobalBreak, pauseGlobalTimer, resumeGlobalTimer, stopGlobalTimer,
      refresh: loadAll,
      factoryReset,
      habits, habitLogs, addHabit, updateHabit, deleteHabit, toggleHabitLog, saveHabitLog,
      dailyFocusGoal, updateDailyFocusGoal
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

