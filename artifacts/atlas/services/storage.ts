import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  Task, Project, Goal, Capture, Memory, FocusSession,
  JournalEntry, DailyPlan, ChatMessage, LifeArea, LifeAreaName
} from '@/types/atlas';

// ─── User-scoped key prefix ───────────────────────────────────
// Set on login / cleared on logout to prevent cross-user data leakage.
let _uid = 'anon';
export function initStorage(userId: string) { _uid = userId; }
export function clearStorageUser() { _uid = 'anon'; }

function key(name: string) { return `@atlas:${_uid}:${name}`; }

const K = {
  tasks: () => key('tasks'),
  projects: () => key('projects'),
  goals: () => key('goals'),
  captures: () => key('captures'),
  memories: () => key('memories'),
  focusSessions: () => key('focusSessions'),
  journal: () => key('journal'),
  dailyPlan: (date: string) => key(`plan:${date}`),
  chatMessages: () => key('chatMessages'),
  lifeAreas: () => key('lifeAreas'),
  seeded: () => key('seeded'),
};

async function getJson<T>(k: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(k);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function setJson<T>(k: string, value: T): Promise<void> {
  await AsyncStorage.setItem(k, JSON.stringify(value));
}

export function genId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 6);
}

// ─── Life Areas ───────────────────────────────────────────────
export const getLifeAreas = () => getJson<LifeArea[]>(K.lifeAreas(), []);
export const saveLifeAreas = (areas: LifeArea[]) => setJson(K.lifeAreas(), areas);

export const LIFE_AREA_NAMES: LifeAreaName[] = ['Business', 'Craft', 'Health', 'Mind', 'Learning'];

export const seedLifeAreas = async (): Promise<LifeArea[]> => {
  const areas: LifeArea[] = [
    { id: genId(), name: 'Business', state: 'attention', momentum: 48, goalCount: 1, tasksDoneToday: 0 },
    { id: genId(), name: 'Craft', state: 'momentum', momentum: 74, goalCount: 1, tasksDoneToday: 0 },
    { id: genId(), name: 'Health', state: 'neglect', momentum: 22, goalCount: 1, tasksDoneToday: 0 },
    { id: genId(), name: 'Mind', state: 'attention', momentum: 55, goalCount: 1, tasksDoneToday: 0 },
    { id: genId(), name: 'Learning', state: 'momentum', momentum: 68, goalCount: 1, tasksDoneToday: 0 },
  ];
  await saveLifeAreas(areas);
  return areas;
};

// ─── Tasks ────────────────────────────────────────────────────
export const getTasks = () => getJson<Task[]>(K.tasks(), []);

export const addTask = async (task: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>): Promise<Task> => {
  const now = new Date().toISOString();
  const newTask: Task = { ...task, id: genId(), createdAt: now, updatedAt: now };
  const tasks = await getTasks();
  await setJson(K.tasks(), [...tasks, newTask]);
  return newTask;
};

export const updateTask = async (id: string, updates: Partial<Task>): Promise<void> => {
  const tasks = await getTasks();
  await setJson(K.tasks(), tasks.map(t => t.id === id ? { ...t, ...updates, updatedAt: new Date().toISOString() } : t));
};

export const deleteTask = async (id: string): Promise<void> => {
  const tasks = await getTasks();
  await setJson(K.tasks(), tasks.filter(t => t.id !== id));
};

export const completeTask = async (id: string): Promise<void> => {
  await updateTask(id, { status: 'done', completedAt: new Date().toISOString() });
};

// ─── Projects ─────────────────────────────────────────────────
export const getProjects = () => getJson<Project[]>(K.projects(), []);

export const addProject = async (project: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>): Promise<Project> => {
  const now = new Date().toISOString();
  const p: Project = { ...project, id: genId(), createdAt: now, updatedAt: now };
  const projects = await getProjects();
  await setJson(K.projects(), [...projects, p]);
  return p;
};

// ─── Goals ────────────────────────────────────────────────────
export const getGoals = () => getJson<Goal[]>(K.goals(), []);

export const addGoal = async (goal: Omit<Goal, 'id' | 'createdAt'>): Promise<Goal> => {
  const g: Goal = { ...goal, id: genId(), createdAt: new Date().toISOString() };
  const goals = await getGoals();
  await setJson(K.goals(), [...goals, g]);
  return g;
};

// ─── Captures ─────────────────────────────────────────────────
export const getCaptures = () => getJson<Capture[]>(K.captures(), []);

export const addCapture = async (capture: Omit<Capture, 'id' | 'createdAt'>): Promise<Capture> => {
  const c: Capture = { ...capture, id: genId(), createdAt: new Date().toISOString() };
  const captures = await getCaptures();
  await setJson(K.captures(), [c, ...captures]);
  return c;
};

export const updateCapture = async (id: string, updates: Partial<Capture>): Promise<void> => {
  const captures = await getCaptures();
  await setJson(K.captures(), captures.map(c => c.id === id ? { ...c, ...updates } : c));
};

// ─── Memories ─────────────────────────────────────────────────
export const getMemories = () => getJson<Memory[]>(K.memories(), []);

export const addMemory = async (memory: Omit<Memory, 'id' | 'createdAt'>): Promise<Memory> => {
  const m: Memory = { ...memory, id: genId(), createdAt: new Date().toISOString() };
  const memories = await getMemories();
  await setJson(K.memories(), [m, ...memories]);
  return m;
};

// ─── Focus Sessions ───────────────────────────────────────────
export const getFocusSessions = () => getJson<FocusSession[]>(K.focusSessions(), []);

export const addFocusSession = async (session: Omit<FocusSession, 'id'>): Promise<FocusSession> => {
  const s: FocusSession = { ...session, id: genId() };
  const sessions = await getFocusSessions();
  await setJson(K.focusSessions(), [...sessions, s]);
  return s;
};

// ─── Journal ──────────────────────────────────────────────────
export const getJournalEntries = () => getJson<JournalEntry[]>(K.journal(), []);

export const saveJournalEntry = async (entry: Omit<JournalEntry, 'id' | 'createdAt'>): Promise<JournalEntry> => {
  const e: JournalEntry = { ...entry, id: genId(), createdAt: new Date().toISOString() };
  const entries = await getJournalEntries();
  const existing = entries.findIndex(j => j.date === entry.date);
  const updated = existing >= 0
    ? entries.map((j, i) => i === existing ? e : j)
    : [e, ...entries];
  await setJson(K.journal(), updated);
  return e;
};

// ─── Daily Plan ───────────────────────────────────────────────
export const getDailyPlan = (date: string) => getJson<DailyPlan | null>(K.dailyPlan(date), null);
export const saveDailyPlan = (plan: DailyPlan) => setJson(K.dailyPlan(plan.date), plan);

// ─── Chat Messages ────────────────────────────────────────────
export const getChatMessages = () => getJson<ChatMessage[]>(K.chatMessages(), []);

export const addChatMessage = async (msg: Omit<ChatMessage, 'id' | 'timestamp'>): Promise<ChatMessage> => {
  const m: ChatMessage = { ...msg, id: genId(), timestamp: new Date().toISOString() };
  const msgs = await getChatMessages();
  await setJson(K.chatMessages(), [...msgs, m]);
  return m;
};

export const clearChatMessages = () => setJson(K.chatMessages(), [] as ChatMessage[]);

// ─── Seeding ──────────────────────────────────────────────────
export const isSeeded = () => getJson<boolean>(K.seeded(), false);
export const markSeeded = () => setJson(K.seeded(), true);
