import { ID, Query, Permission, Role } from 'react-native-appwrite';
import { databases, storage as appwriteStorage, DATABASE_ID, VOICE_NOTES_BUCKET_ID } from './appwrite';
import type {
  Task, Project, Goal, Capture, Memory, FocusSession,
  JournalEntry, DailyPlan, ChatMessage, LifeArea, LifeAreaName, Tag, DailyDirective, Review,
  Habit, HabitLog
} from '@/types/atlas';
import AsyncStorage from '@react-native-async-storage/async-storage';

let _uid = 'anon';
export function initStorage(userId: string) { _uid = userId; }
export function clearStorageUser() { _uid = 'anon'; }

function getUserPerms() {
    if (_uid === 'anon' || _uid.startsWith('local_')) return [];
    return [
        Permission.read(Role.user(_uid)),
        Permission.update(Role.user(_uid)),
        Permission.delete(Role.user(_uid))
    ];
}

// Ensure local ID compatibility while giving unique IDs for Appwrite
export function genId(): string {
  return ID.unique();
}

// ─── Life Areas ───────────────────────────────────────────────
export const getLifeAreas = async (): Promise<LifeArea[]> => {
  try {
    const raw = await AsyncStorage.getItem(`@atlas:${_uid}:lifeAreas`);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
};

export const saveLifeAreas = async (areas: LifeArea[]) => {
  await AsyncStorage.setItem(`@atlas:${_uid}:lifeAreas`, JSON.stringify(areas));
};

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

// ─── Tags ─────────────────────────────────────────────────────
export const getTags = async (): Promise<Tag[]> => {
    try {
        const res = await databases.listDocuments(DATABASE_ID, 'tags');
        return res.documents.map(d => ({ id: d.$id, name: d.name, color: d.color, createdAt: d.$createdAt })) as Tag[];
    } catch { return []; }
};

export const saveTags = async (tags: Tag[]) => {}; // Handled individually

export const addTag = async (tag: Omit<Tag, 'id' | 'createdAt'>): Promise<Tag> => {
    const doc = await databases.createDocument(DATABASE_ID, 'tags', genId(), {
        name: tag.name,
        color: tag.color
    }, getUserPerms());
    return { id: doc.$id, name: doc.name, color: doc.color, createdAt: doc.$createdAt };
};

export const updateTag = async (id: string, updates: Partial<Tag>): Promise<void> => {
    await databases.updateDocument(DATABASE_ID, 'tags', id, updates);
};

export const deleteTag = async (id: string): Promise<void> => {
    await databases.deleteDocument(DATABASE_ID, 'tags', id);
};

export const seedTags = async (): Promise<Tag[]> => {
  return [];
};

// ─── Tasks ────────────────────────────────────────────────────
export const getTasks = async (): Promise<Task[]> => {
    try {
        const res = await databases.listDocuments(DATABASE_ID, 'tasks', [Query.limit(500)]);
        return res.documents.map(d => {
            let lifeAreaId = undefined;
            let projectId = undefined;
            const cleanTags = (d.tagIds || []).filter((t: string) => {
                if (t.startsWith('lifeAreaId:')) {
                    lifeAreaId = t.split(':')[1];
                    return false;
                }
                if (t.startsWith('projectId:')) {
                    projectId = t.split(':')[1];
                    return false;
                }
                return true;
            });
            return {
                ...d,
                id: d.$id,
                tagIds: cleanTags,
                lifeAreaId,
                projectId
            };
        }) as unknown as Task[];
    } catch(e) {
        console.error('Failed to get tasks:', e);
        return [];
    }
};

export const addTask = async (task: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>): Promise<Task> => {
    let tags = task.tagIds ? [...task.tagIds] : [];
    if (task.lifeAreaId) tags.push(`lifeAreaId:${task.lifeAreaId}`);
    if (task.projectId) tags.push(`projectId:${task.projectId}`);

    // Strictly send ONLY fields that are known to exist in the Appwrite schema
    const payload = {
        title: task.title,
        status: task.status,
        priority: task.priority,
        leverageScore: task.leverageScore || 50,
        completedAt: task.completedAt || null,
        scheduledFor: task.scheduledFor || null,
        dueDate: task.dueDate || null,
        recurrenceRule: task.recurrenceRule || null,
        reminderTime: task.reminderTime || null,
        tagIds: tags,
        notes: task.notes || null,
        sourceCaptureId: task.sourceCaptureId || null
    };

    const doc = await databases.createDocument(DATABASE_ID, 'tasks', genId(), payload, getUserPerms());
    return { ...task, id: doc.$id, createdAt: doc.$createdAt, updatedAt: doc.$updatedAt } as unknown as Task;
};

export const updateTask = async (id: string, updates: Partial<Task>): Promise<void> => {
    const { lifeAreaId, ...restUpdates } = updates;
    await databases.updateDocument(DATABASE_ID, 'tasks', id, restUpdates);
};

export const deleteTask = async (id: string): Promise<void> => {
    await databases.deleteDocument(DATABASE_ID, 'tasks', id);
};

export const completeTask = async (id: string): Promise<void> => {
  await updateTask(id, { status: 'done', completedAt: new Date().toISOString() });
};

// ─── Captures ─────────────────────────────────────────────────
export const getCaptures = async (): Promise<Capture[]> => {
    try {
        const res = await databases.listDocuments(DATABASE_ID, 'captures', [Query.limit(100), Query.orderDesc('$createdAt')]);
        return res.documents.map(d => ({
            ...d,
            id: d.$id,
            extractedTasks: d.extractedTasksJson ? JSON.parse(d.extractedTasksJson) : [],
            extractedMemories: d.extractedMemoriesJson ? JSON.parse(d.extractedMemoriesJson) : [],
            createdAt: d.$createdAt
        })) as unknown as Capture[];
    } catch { return []; }
};

export const addCapture = async (capture: Omit<Capture, 'id' | 'createdAt'>): Promise<Capture> => {
    const doc = await databases.createDocument(DATABASE_ID, 'captures', genId(), {
        type: capture.type,
        status: capture.status,
        rawText: capture.rawText || null,
        transcript: capture.transcript || null,
        summary: capture.summary || null,
        extractedTasksJson: capture.extractedTasks ? JSON.stringify(capture.extractedTasks) : null,
        extractedMemoriesJson: capture.extractedMemories ? JSON.stringify(capture.extractedMemories) : null
    }, getUserPerms());
    return { ...capture, id: doc.$id, createdAt: doc.$createdAt };
};

export const updateCapture = async (id: string, updates: Partial<Capture>): Promise<void> => {
    const payload: any = { ...updates };
    if (updates.extractedTasks) payload.extractedTasksJson = JSON.stringify(updates.extractedTasks);
    if (updates.extractedMemories) payload.extractedMemoriesJson = JSON.stringify(updates.extractedMemories);
    delete payload.extractedTasks;
    delete payload.extractedMemories;
    
    await databases.updateDocument(DATABASE_ID, 'captures', id, payload);
};

export const deleteCapture = async (id: string): Promise<void> => {
    await databases.deleteDocument(DATABASE_ID, 'captures', id);
};

// ─── Memories ─────────────────────────────────────────────────
export const getMemories = async (): Promise<Memory[]> => {
    try {
        const res = await databases.listDocuments(DATABASE_ID, 'memories', [Query.limit(500), Query.orderDesc('$createdAt')]);
        return res.documents.map(d => ({
            ...d,
            id: d.$id,
            createdAt: d.$createdAt
        })) as unknown as Memory[];
    } catch { return []; }
};

export const addMemory = async (memory: Omit<Memory, 'id' | 'createdAt'>): Promise<Memory> => {
    const doc = await databases.createDocument(DATABASE_ID, 'memories', genId(), {
        type: memory.type,
        content: memory.content,
        mode: memory.mode,
        importance: memory.importance,
        tags: memory.tags || [],
        sourceCaptureId: memory.sourceCaptureId || null
    }, getUserPerms());
    return { ...memory, id: doc.$id, createdAt: doc.$createdAt };
};

export const updateMemory = async (id: string, updates: Partial<Memory>): Promise<void> => {
    await databases.updateDocument(DATABASE_ID, 'memories', id, updates);
};

export const deleteMemory = async (id: string): Promise<void> => {
    await databases.deleteDocument(DATABASE_ID, 'memories', id);
};

// ─── Chat Messages ──────────────────────────────────────────────
export const getChatMessages = async (): Promise<ChatMessage[]> => {
    try {
        // Fallback to AsyncStorage for chat messages to save database space for now
        const raw = await AsyncStorage.getItem(`@atlas:${_uid}:chatMessages`);
        return raw ? JSON.parse(raw) : [];
    } catch { return []; }
};

export const addChatMessage = async (msg: Omit<ChatMessage, 'id' | 'timestamp'>): Promise<ChatMessage> => {
    const m: ChatMessage = { ...msg, id: genId(), timestamp: new Date().toISOString() };
    const msgs = await getChatMessages();
    await AsyncStorage.setItem(`@atlas:${_uid}:chatMessages`, JSON.stringify([...msgs, m]));
    return m;
};

export const clearChatMessages = async (): Promise<void> => {
    await AsyncStorage.removeItem(`@atlas:${_uid}:chatMessages`);
};

// ─── Unimplemented / Stubbed ────────────────────────────────────
// Keeping these in AsyncStorage for now to prevent massive schema bloat
export const getProjects = async (): Promise<Project[]> => {
  try {
    const raw = await AsyncStorage.getItem(`@atlas:${_uid}:projects`);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
};
export const addProject = async (p: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>): Promise<Project> => {
  const proj: Project = { ...p, id: genId(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  const projs = await getProjects();
  await AsyncStorage.setItem(`@atlas:${_uid}:projects`, JSON.stringify([...projs, proj]));
  return proj;
};
export const updateProject = async (id: string, updates: Partial<Project>): Promise<void> => {
  const projs = await getProjects();
  const next = projs.map(p => p.id === id ? { ...p, ...updates, updatedAt: new Date().toISOString() } : p);
  await AsyncStorage.setItem(`@atlas:${_uid}:projects`, JSON.stringify(next));
};
export const deleteProject = async (id: string): Promise<void> => {
  const projs = await getProjects();
  await AsyncStorage.setItem(`@atlas:${_uid}:projects`, JSON.stringify(projs.filter(p => p.id !== id)));
};

export const getGoals = async (): Promise<Goal[]> => {
  try {
    const raw = await AsyncStorage.getItem(`@atlas:${_uid}:goals`);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
};
export const addGoal = async (g: Omit<Goal, 'id' | 'createdAt'>): Promise<Goal> => {
  const goal: Goal = { ...g, id: genId(), createdAt: new Date().toISOString() };
  const goals = await getGoals();
  await AsyncStorage.setItem(`@atlas:${_uid}:goals`, JSON.stringify([...goals, goal]));
  return goal;
};
export const updateGoal = async (id: string, updates: Partial<Goal>): Promise<void> => {
  const goals = await getGoals();
  const next = goals.map(g => g.id === id ? { ...g, ...updates } : g);
  await AsyncStorage.setItem(`@atlas:${_uid}:goals`, JSON.stringify(next));
};
export const deleteGoal = async (id: string): Promise<void> => {
  const goals = await getGoals();
  await AsyncStorage.setItem(`@atlas:${_uid}:goals`, JSON.stringify(goals.filter(g => g.id !== id)));
};

export const getFocusSessions = async (): Promise<FocusSession[]> => {
  try {
    const raw = await AsyncStorage.getItem(`@atlas:${_uid}:focusSessions`);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
};
export const addFocusSession = async (s: Omit<FocusSession, 'id'>): Promise<FocusSession> => {
  const session: FocusSession = { ...s, id: genId() };
  const sessions = await getFocusSessions();
  await AsyncStorage.setItem(`@atlas:${_uid}:focusSessions`, JSON.stringify([...sessions, session]));
  return session;
};
export const updateFocusSession = async (id: string, updates: Partial<FocusSession>): Promise<void> => {
  const sessions = await getFocusSessions();
  const next = sessions.map(s => s.id === id ? { ...s, ...updates } : s);
  await AsyncStorage.setItem(`@atlas:${_uid}:focusSessions`, JSON.stringify(next));
};
export const deleteFocusSession = async (id: string): Promise<void> => {
  const sessions = await getFocusSessions();
  await AsyncStorage.setItem(`@atlas:${_uid}:focusSessions`, JSON.stringify(sessions.filter(s => s.id !== id)));
};

export const getReviews = async (): Promise<Review[]> => {
  try {
    const raw = await AsyncStorage.getItem(`@atlas:${_uid}:reviews`);
    if (!raw) {
      // Fallback: migrate old journals to reviews if needed, though they were stubbed.
      return [];
    }
    return JSON.parse(raw);
  } catch { return []; }
};

export const addReview = async (r: Omit<Review, 'id' | 'createdAt'>): Promise<Review> => {
  const review: Review = { ...r, id: genId(), createdAt: new Date().toISOString() };
  const reviews = await getReviews();
  await AsyncStorage.setItem(`@atlas:${_uid}:reviews`, JSON.stringify([...reviews, review]));
  return review;
};

export const updateReview = async (id: string, updates: Partial<Review>): Promise<void> => {
  const reviews = await getReviews();
  const next = reviews.map(r => r.id === id ? { ...r, ...updates } : r);
  await AsyncStorage.setItem(`@atlas:${_uid}:reviews`, JSON.stringify(next));
};

export const deleteReview = async (id: string): Promise<void> => {
  const reviews = await getReviews();
  await AsyncStorage.setItem(`@atlas:${_uid}:reviews`, JSON.stringify(reviews.filter(r => r.id !== id)));
};

export const getDailyPlan = async () => null;
export const saveDailyPlan = async () => {};

export const getDailyDirective = async (): Promise<DailyDirective | null> => {
  try {
    const raw = await AsyncStorage.getItem(`@atlas:${_uid}:dailyDirective`);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
};
export const saveDailyDirective = async (d: DailyDirective) => {
  await AsyncStorage.setItem(`@atlas:${_uid}:dailyDirective`, JSON.stringify(d));
};

export const isSeeded = async () => {
    const val = await AsyncStorage.getItem(`@atlas:${_uid}:seeded`);
    return val === 'true';
};
export const markSeeded = async () => {
    await AsyncStorage.setItem(`@atlas:${_uid}:seeded`, 'true');
};

// ─── Habits ───────────────────────────────────────────────────
export const getHabits = async (): Promise<Habit[]> => {
    try {
        const res = await databases.listDocuments(DATABASE_ID, 'habits', [Query.limit(100)]);
        return res.documents.map(d => {
            let freq = d.frequency;
            let desc = d.description || '';
            if (desc.includes('[FREQ:')) {
                const match = desc.match(/\[FREQ:(.*?)\](.*)/);
                if (match) {
                    freq = match[1];
                    desc = match[2].trim();
                }
            }
            return {
                ...d,
                id: d.$id,
                frequency: freq,
                description: desc || undefined,
                createdAt: d.$createdAt
            };
        }) as unknown as Habit[];
    } catch { return []; }
};

export const addHabit = async (habit: Omit<Habit, 'id' | 'createdAt'>): Promise<Habit> => {
    let appwriteFreq = habit.frequency || 'daily';
    let desc = habit.description || '';
    
    if (!['daily', 'weekly', 'monthly', 'yearly'].includes(appwriteFreq.toLowerCase())) {
        desc = `[FREQ:${appwriteFreq}] ${desc}`.trim();
        appwriteFreq = 'weekly';
    } else {
        appwriteFreq = appwriteFreq.toLowerCase();
    }

    const payload: any = {
        habitName: habit.habitName,
        frequency: appwriteFreq,
        habitType: habit.habitType || 'build',
        goal: 'None',
        reminderInterval: 1,
        difficultyLevel: 'easy',
        isPublic: false,
    };
    if (desc) payload.description = desc;
    if (habit.durationMinutes) payload.durationMinutes = habit.durationMinutes;
    if (habit.Color) payload.Color = habit.Color;
    if (habit.lifeAreaId) payload.lifeAreaId = habit.lifeAreaId;

    const doc = await databases.createDocument(DATABASE_ID, 'habits', genId(), payload, getUserPerms());
    return { ...habit, id: doc.$id, createdAt: doc.$createdAt } as unknown as Habit;
};

export const updateHabit = async (id: string, updates: Partial<Habit>): Promise<void> => {
    let payload: any = { ...updates };
    
    // If updating frequency, we must fetch the current habit to handle the description packing
    if (updates.frequency) {
        const current = (await getHabits()).find(h => h.id === id);
        let appwriteFreq = updates.frequency;
        let desc = updates.description !== undefined ? updates.description : (current?.description || '');
        
        if (!['daily', 'weekly', 'monthly', 'yearly'].includes(appwriteFreq.toLowerCase())) {
            payload.description = `[FREQ:${appwriteFreq}] ${desc}`.trim();
            payload.frequency = 'weekly';
        } else {
            payload.frequency = appwriteFreq.toLowerCase();
            payload.description = desc || null;
        }
    }
    
    await databases.updateDocument(DATABASE_ID, 'habits', id, payload);
};

export const deleteHabit = async (id: string): Promise<void> => {
    // Delete associated logs
    const logs = await getHabitLogs();
    const logsToDelete = logs.filter(l => l.habitId === id);
    for (const log of logsToDelete) {
        await deleteHabitLog(log.id);
    }
    await databases.deleteDocument(DATABASE_ID, 'habits', id);
};

// ─── Habit Logs ───────────────────────────────────────────────
export const getHabitLogs = async (): Promise<HabitLog[]> => {
    try {
        const res = await databases.listDocuments(DATABASE_ID, 'habit_logs', [Query.limit(500), Query.orderDesc('date')]);
        return res.documents.map(d => ({
            ...d,
            id: d.$id,
            createdAt: d.$createdAt
        })) as unknown as HabitLog[];
    } catch { return []; }
};

export const addHabitLog = async (log: Omit<HabitLog, 'id' | 'createdAt'>): Promise<HabitLog> => {
    const payload: any = {
        habitId: log.habitId,
        date: log.date,
    };
    if (log.completionStatus) {
        payload.completionStatus = log.completionStatus === 'done' ? 'completed' : log.completionStatus;
    } else {
        payload.completionStatus = 'completed';
    }
    if (log.notes !== undefined) payload.notes = log.notes;
    if (log.actualDurationMinutes !== undefined) payload.actualDurationMinutes = log.actualDurationMinutes;
    if (log.motivationLevel !== undefined) payload.motivationLevel = log.motivationLevel;
    if (log.mood !== undefined) payload.mood = log.mood;

    const doc = await databases.createDocument(DATABASE_ID, 'habit_logs', genId(), payload, getUserPerms());
    return { ...log, id: doc.$id, createdAt: doc.$createdAt } as unknown as HabitLog;
};

export const updateHabitLog = async (id: string, updates: Partial<HabitLog>): Promise<void> => {
    const payload: any = { ...updates };
    if (payload.id) delete payload.id;
    if (payload.createdAt) delete payload.createdAt;
    if (payload.completionStatus === 'done') payload.completionStatus = 'completed';
    
    await databases.updateDocument(DATABASE_ID, 'habit_logs', id, payload);
};

export const deleteHabitLog = async (id: string): Promise<void> => {
    await databases.deleteDocument(DATABASE_ID, 'habit_logs', id);
};

// ─── Custom API Settings ───────────────────────────────────────
export interface CustomApiKeys {
  relayServerUrl?: string;
  relayApiKey?: string;
  githubKey?: string;
  githubModel?: string;
  groqKey?: string;
  groqModel?: string;
  openRouterKey?: string;
  openRouterModel?: string;
  nvidiaKey?: string;
  nvidiaModel?: string;
}

export const getCustomApiKeys = async (): Promise<CustomApiKeys> => {
  try {
    const raw = await AsyncStorage.getItem(`@atlas:${_uid}:customApiKeys`);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
};

export const saveCustomApiKeys = async (keys: CustomApiKeys) => {
  await AsyncStorage.setItem(`@atlas:${_uid}:customApiKeys`, JSON.stringify(keys));
};

export const wipeAllData = async () => {
  // Clear Local Storage (except API keys)
  const keysToClear = [
    'lifeAreas', 'chatMessages', 'projects', 'goals', 'reviews', 'dailyDirective', 'seeded'
  ];
  for (const k of keysToClear) {
    await AsyncStorage.removeItem(`@atlas:${_uid}:${k}`);
  }

  // Clear Appwrite Collections
  const collections = ['tags', 'tasks', 'captures', 'memories', 'habits', 'habit_logs'];
  for (const coll of collections) {
    try {
      let hasMore = true;
      while (hasMore) {
        // Omitting Query.limit to avoid any potential Appwrite query index/validation errors
        const res = await databases.listDocuments(DATABASE_ID, coll);
        for (const doc of res.documents) {
          await databases.deleteDocument(DATABASE_ID, coll, doc.$id);
        }
        if (res.documents.length === 0) hasMore = false;
      }
    } catch (e) {
      console.warn(`Failed to clear collection ${coll}:`, e);
    }
  }
};


