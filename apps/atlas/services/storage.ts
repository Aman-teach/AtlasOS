import { enqueueOperation } from './syncQueue';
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

function isLocalUser() {
    return _uid === 'anon' || _uid.startsWith('local_');
}

function compact<T extends Record<string, any>>(payload: T): Partial<T> {
    return Object.fromEntries(
        Object.entries(payload).filter(([, value]) => value !== undefined)
    ) as Partial<T>;
}

async function getLocal<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(`@atlas:${_uid}:${key}`);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

async function setLocal<T>(key: string, value: T) {
  await AsyncStorage.setItem(`@atlas:${_uid}:${key}`, JSON.stringify(value));
}
// Ensure local ID compatibility while giving unique IDs for Appwrite
export function genId(): string {
  return ID.unique();
}

// ─── Life Areas ───────────────────────────────────────────────
export const getLifeAreas = async (): Promise<LifeArea[]> => {
  if (isLocalUser()) return getLocal('lifeAreas', []);

  try {
    const res = await databases.listDocuments(DATABASE_ID, 'life_areas', [Query.limit(100)]);
    const areas = res.documents.map(d => ({
      id: d.$id,
      name: d.name,
      state: d.state,
      momentum: d.momentum,
      level: d.level ?? undefined,
      xp: d.xp ?? undefined,
      goalCount: d.goalCount ?? 0,
      tasksDoneToday: d.tasksDoneToday ?? 0,
    })) as LifeArea[];

    if (areas.length > 0) return areas;

    const localAreas = await getLocal<LifeArea[]>('lifeAreas', []);
    if (localAreas.length > 0) {
      await saveLifeAreas(localAreas);
      return localAreas;
    }
    return [];
  } catch (e) {
    console.warn('Failed to get cloud life areas, using local fallback:', e);
    return getLocal('lifeAreas', []);
  }
};

export const saveLifeAreas = async (areas: LifeArea[]) => {
  await setLocal('lifeAreas', areas);
  if (isLocalUser()) return;

  try {
    const existing = await databases.listDocuments(DATABASE_ID, 'life_areas', [Query.limit(100)]);
    const existingIds = new Set(existing.documents.map(d => d.$id));

    for (const area of areas) {
      const payload = compact({
        name: area.name,
        state: area.state,
        momentum: area.momentum,
        level: area.level,
        xp: area.xp,
        goalCount: area.goalCount,
        tasksDoneToday: area.tasksDoneToday,
      });

      if (existingIds.has(area.id)) {
        await databases.updateDocument(DATABASE_ID, 'life_areas', area.id, payload);
      } else {
        await databases.createDocument(DATABASE_ID, 'life_areas', area.id, payload, getUserPerms());
      }
    }
  } catch (e) {
    console.warn('Failed to save life areas to cloud:', e);
  }
};


export const updateLifeArea = async (id: string, updates: Partial<LifeArea>): Promise<void> => {
  const payload = compact(updates);
  if (!isLocalUser()) {
    try {
      await databases.updateDocument(DATABASE_ID, 'life_areas', id, payload);
    } catch (e) {
      console.warn('Life Area update saved locally, will sync to cloud when online:', e);
      await enqueueOperation({ action: 'UPDATE', collectionId: 'life_areas', documentId: id, payload });
    }
  }
  
  const areas = await getLocal<LifeArea[]>('lifeAreas', []);
  const next = areas.map(a => a.id === id ? { ...a, ...updates } : a);
  await setLocal('lifeAreas', next);
};

export const deleteLifeArea = async (id: string): Promise<void> => {
  if (!isLocalUser()) {
    try {
      await databases.deleteDocument(DATABASE_ID, 'life_areas', id);
    } catch (e) {
      console.warn('Failed to delete cloud life area, using local fallback:', e);
    }
  }
  const areas = await getLocal<LifeArea[]>('lifeAreas', []);
  await setLocal('lifeAreas', areas.filter(a => a.id !== id));
};

export const LIFE_AREA_NAMES: LifeAreaName[] = ['Business', 'Craft', 'Health', 'Mind', 'Learning'];

export const seedLifeAreas = async (): Promise<LifeArea[]> => {
  const areas: LifeArea[] = [
    { id: genId(), name: 'Business', state: 'neglect', momentum: 0, goalCount: 1, tasksDoneToday: 0 },
    { id: genId(), name: 'Craft', state: 'neglect', momentum: 0, goalCount: 1, tasksDoneToday: 0 },
    { id: genId(), name: 'Health', state: 'neglect', momentum: 0, goalCount: 1, tasksDoneToday: 0 },
    { id: genId(), name: 'Mind', state: 'neglect', momentum: 0, goalCount: 1, tasksDoneToday: 0 },
    { id: genId(), name: 'Learning', state: 'neglect', momentum: 0, goalCount: 1, tasksDoneToday: 0 },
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
const parseTaskDocument = (d: any): Task => {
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
    let subtasksJson = undefined;
    let extrasJson: any = {};
    let notes = d.notes || '';

    if (notes.includes('<!--ATLAS_EXTRAS:')) {
        const parts = notes.split('<!--ATLAS_EXTRAS:');
        notes = parts[0].trim();
        const extrasStr = parts[1].split('-->')[0].trim();
        try { extrasJson = JSON.parse(extrasStr); } catch(e) {}
        notes = notes + (parts[1].split('-->')[1] || '');
    }

    if (notes.includes('<!--ATLAS_SUBTASKS:')) {
        const parts = notes.split('<!--ATLAS_SUBTASKS:');
        notes = parts[0].trim();
        subtasksJson = parts[1].split('-->')[0].trim();
        notes = notes + (parts[1].split('-->')[1] || '');
    }

    return {
        ...d,
        ...extrasJson,
        id: d.$id,
        tagIds: cleanTags,
        notes: notes,
        subtasksJson: subtasksJson,
        lifeAreaId,
        projectId,
        createdAt: d.$createdAt,
        updatedAt: d.$updatedAt
    } as unknown as Task;
};



export const getTask = async (id: string): Promise<Task | null> => {
    try {
        const d = await databases.getDocument(DATABASE_ID, 'tasks', id);
        return parseTaskDocument(d);
    } catch(e) {
        console.error('Failed to get task:', e);
        return null;
    }
};

export const getTasks = async (): Promise<Task[]> => {
    if (isLocalUser()) return getLocal('tasks', []);
    try {
        const res = await databases.listDocuments(DATABASE_ID, 'tasks', [Query.limit(500)]);
        const tasks = res.documents.map(parseTaskDocument);
        // Cache cloud result locally so we can serve it offline
        if (tasks.length > 0) await setLocal('tasks', tasks);
        return tasks;
    } catch(e) {
        console.warn('Offline: returning local task cache', e);
        return getLocal('tasks', []);
    }
};

export const addTask = async (task: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>): Promise<Task> => {
    let tags = task.tagIds ? [...task.tagIds] : [];
    if (task.lifeAreaId) tags.push(`lifeAreaId:${task.lifeAreaId}`);
    if (task.projectId) tags.push(`projectId:${task.projectId}`);

    let finalNotes = task.notes || '';
    
    let extras: any = {};
    if (task.estimateMin !== undefined) extras.estimateMin = task.estimateMin;
    if (task.defaultFocusMin !== undefined) extras.defaultFocusMin = task.defaultFocusMin;
    if (task.sessionCount !== undefined) extras.sessionCount = task.sessionCount;
    if (task.sessionDurationMin !== undefined) extras.sessionDurationMin = task.sessionDurationMin;
    if (task.accumulatedFocusMin !== undefined) extras.accumulatedFocusMin = task.accumulatedFocusMin;
    if (task.dependsOn !== undefined) extras.dependsOn = task.dependsOn;

    if (task.subtasksJson) {
        finalNotes = finalNotes + (finalNotes ? '\n\n' : '') + `<!--ATLAS_SUBTASKS:${task.subtasksJson}-->`;
    }
    if (Object.keys(extras).length > 0) {
        finalNotes = finalNotes + (finalNotes ? '\n\n' : '') + `<!--ATLAS_EXTRAS:${JSON.stringify(extras)}-->`;
    }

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
        notes: finalNotes || null,
        sourceCaptureId: task.sourceCaptureId || null
    };

    const now = new Date().toISOString();
    const localId = genId();
    const localTask: Task = { ...task, id: localId, createdAt: now, updatedAt: now } as unknown as Task;

    // 1. Write to local cache immediately (zero latency, works offline)
    const existing = await getLocal<Task[]>('tasks', []);
    await setLocal('tasks', [...existing, localTask]);

    if (!isLocalUser()) {
        try {
            const doc = await databases.createDocument(DATABASE_ID, 'tasks', localId, payload, getUserPerms());
            const cloudTask = { ...localTask, id: doc.$id, createdAt: doc.$createdAt, updatedAt: doc.$updatedAt } as unknown as Task;
            // Update local cache entry with cloud timestamps
            const all = await getLocal<Task[]>('tasks', []);
            await setLocal('tasks', all.map(t => t.id === localId ? cloudTask : t));
            return cloudTask;
        } catch (e) {
            console.warn('Task saved locally, will sync to cloud when online:', e);
            await enqueueOperation({ action: 'CREATE', collectionId: 'tasks', documentId: localId, payload });
        }
    }

    return localTask;
};

export const updateTask = async (id: string, updates: Partial<Task>, currentTaskObj?: Task): Promise<void> => {
    const allowedKeys = [
        'title', 'status', 'priority', 'leverageScore', 'completedAt', 
        'scheduledFor', 'dueDate', 'recurrenceRule', 'reminderTime', 
        'tagIds', 'notes', 'sourceCaptureId'
    ];
    
    const payload: any = {};
    for (const key of allowedKeys) {
        if (key in updates) {
            payload[key] = (updates as any)[key];
        }
    }

    const currentTask = currentTaskObj || await getTask(id);
    if (!currentTask) return;

    if ('tagIds' in updates || 'lifeAreaId' in updates || 'projectId' in updates) {
        const finalTags = updates.tagIds !== undefined ? [...updates.tagIds] : [...(currentTask.tagIds || [])];
        const finalLifeAreaId = updates.lifeAreaId !== undefined ? updates.lifeAreaId : currentTask.lifeAreaId;
        const finalProjectId = updates.projectId !== undefined ? updates.projectId : currentTask.projectId;

        if (finalLifeAreaId) finalTags.push(`lifeAreaId:${finalLifeAreaId}`);
        if (finalProjectId) finalTags.push(`projectId:${finalProjectId}`);
        
        payload.tagIds = finalTags;
    }

    const extraKeys = ['estimateMin', 'defaultFocusMin', 'sessionCount', 'sessionDurationMin', 'accumulatedFocusMin', 'dependsOn'];
    const hasNotesOrExtras = 'notes' in updates || 'subtasksJson' in updates || extraKeys.some(k => k in updates);

    if (hasNotesOrExtras) {
        // We need to merge notes and subtasksJson
        let currentNotes = updates.notes !== undefined ? updates.notes : (currentTask.notes || '');
        let currentSubtasks = updates.subtasksJson !== undefined ? updates.subtasksJson : (currentTask.subtasksJson || '');
        
        let extras: any = {};
        for (const k of extraKeys) {
            if (k in updates) extras[k] = (updates as any)[k];
            else if ((currentTask as any)[k] !== undefined) extras[k] = (currentTask as any)[k];
        }

        let finalNotes = currentNotes;
        if (currentSubtasks) {
            finalNotes = finalNotes + (finalNotes ? '\n\n' : '') + `<!--ATLAS_SUBTASKS:${currentSubtasks}-->`;
        }
        if (Object.keys(extras).length > 0) {
            finalNotes = finalNotes + (finalNotes ? '\n\n' : '') + `<!--ATLAS_EXTRAS:${JSON.stringify(extras)}-->`;
        }
        payload.notes = finalNotes || null;
    }

    // 2. Update local cache immediately (UI already updated by AtlasContext, this keeps cache in sync)
    const cachedTasks = await getLocal<Task[]>('tasks', []);
    const updatedCache = cachedTasks.map(t => t.id === id ? { ...t, ...updates, updatedAt: new Date().toISOString() } : t);
    await setLocal('tasks', updatedCache);

    if (!isLocalUser() && Object.keys(payload).length > 0) {
        try {
            await databases.updateDocument(DATABASE_ID, 'tasks', id, payload);
        } catch (e) {
            console.warn('Task update saved locally, will sync to cloud when online:', e);
            await enqueueOperation({ action: 'UPDATE', collectionId: 'tasks', documentId: id, payload });
        }
    }
};

export const deleteTask = async (id: string): Promise<void> => {
    // Remove from local cache immediately
    const cachedTasks = await getLocal<Task[]>('tasks', []);
    await setLocal('tasks', cachedTasks.filter(t => t.id !== id));

    if (!isLocalUser()) {
        try {
            await databases.deleteDocument(DATABASE_ID, 'tasks', id);
        } catch (e) {
            console.warn('Failed to delete task from cloud:', e);
            await enqueueOperation({ action: 'DELETE', collectionId: 'tasks', documentId: id });
        }
    }
};

export const completeTask = async (id: string, currentTaskObj?: Task): Promise<void> => {
  await updateTask(id, { status: 'done', completedAt: new Date().toISOString() }, currentTaskObj);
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
    if (isLocalUser()) return getLocal('memories', []);
    try {
        const res = await databases.listDocuments(DATABASE_ID, 'memories', [Query.limit(500), Query.orderDesc('$createdAt')]);
        const memories = res.documents.map(d => ({
            ...d,
            id: d.$id,
            createdAt: d.$createdAt
        })) as unknown as Memory[];
        if (memories.length > 0) await setLocal('memories', memories);
        return memories;
    } catch (e) {
        console.warn('Offline: returning local memory cache', e);
        return getLocal('memories', []);
    }
};

export const addMemory = async (memory: Omit<Memory, 'id' | 'createdAt'>): Promise<Memory> => {
    const localId = genId();
    const now = new Date().toISOString();
    const localMemory: Memory = { ...memory, id: localId, createdAt: now };

    // Write locally first
    const cached = await getLocal<Memory[]>('memories', []);
    await setLocal('memories', [localMemory, ...cached]);

    if (!isLocalUser()) {
        try {
            const doc = await databases.createDocument(DATABASE_ID, 'memories', localId, {
                type: memory.type,
                content: memory.content,
                mode: memory.mode,
                importance: memory.importance,
                tags: memory.tags || [],
                sourceCaptureId: memory.sourceCaptureId || null
            }, getUserPerms());
            const cloudMemory: Memory = { ...localMemory, id: doc.$id, createdAt: doc.$createdAt };
            const all = await getLocal<Memory[]>('memories', []);
            await setLocal('memories', all.map(m => m.id === localId ? cloudMemory : m));
            return cloudMemory;
        } catch (e) {
            console.warn('Memory saved locally, will sync to cloud when online:', e);
        }
    }
    return localMemory;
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

export const getProjects = async (): Promise<Project[]> => {
  if (isLocalUser()) return getLocal('projects', []);

  try {
    const res = await databases.listDocuments(DATABASE_ID, 'projects', [Query.limit(500)]);
    const projects = res.documents.map(d => ({
      id: d.$id,
      goalId: d.goalId ?? undefined,
      lifeAreaId: d.lifeAreaId ?? undefined,
      title: d.title,
      description: d.description ?? undefined,
      dueDate: d.dueDate ?? undefined,
      reminderTime: d.reminderTime ?? undefined,
      status: d.status,
      completedAt: d.completedAt ?? undefined,
      createdAt: d.$createdAt,
      updatedAt: d.$updatedAt,
    })) as Project[];

    if (projects.length > 0) return projects;

    const localProjects = await getLocal<Project[]>('projects', []);
    for (const project of localProjects) {
      try {
        await databases.createDocument(DATABASE_ID, 'projects', project.id, compact({
          goalId: project.goalId,
          lifeAreaId: project.lifeAreaId,
          title: project.title,
          description: project.description,
          dueDate: project.dueDate,
          reminderTime: project.reminderTime,
          status: project.status,
          completedAt: project.completedAt,
        }), getUserPerms());
      } catch {}
    }
    return localProjects;
  } catch (e) {
    console.warn('Failed to get cloud projects, using local fallback:', e);
    return getLocal('projects', []);
  }
};

export const addProject = async (p: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>): Promise<Project> => {
  const now = new Date().toISOString();
  const project: Project = { ...p, id: genId(), createdAt: now, updatedAt: now };

  if (!isLocalUser()) {
    try {
      const doc = await databases.createDocument(DATABASE_ID, 'projects', project.id, compact({
        goalId: p.goalId,
        lifeAreaId: p.lifeAreaId,
        title: p.title,
        description: p.description,
        dueDate: p.dueDate,
        reminderTime: p.reminderTime,
        status: p.status,
        completedAt: p.completedAt,
      }), getUserPerms());
      return { ...project, id: doc.$id, createdAt: doc.$createdAt, updatedAt: doc.$updatedAt };
    } catch (e) {
      console.warn('Failed to add cloud project, using local fallback:', e);
    }
  }

  const projects = await getLocal<Project[]>('projects', []);
  await setLocal('projects', [...projects, project]);
  return project;
};

export const updateProject = async (id: string, updates: Partial<Project>): Promise<void> => {
  if (!isLocalUser()) {
    try {
      const { id: _id, createdAt, updatedAt, ...payload } = updates;
      await databases.updateDocument(DATABASE_ID, 'projects', id, compact(payload));
      return;
    } catch (e) {
      console.warn('Failed to update cloud project, using local fallback:', e);
    }
  }

  const projects = await getLocal<Project[]>('projects', []);
  const next = projects.map(p => p.id === id ? { ...p, ...updates, updatedAt: new Date().toISOString() } : p);
  await setLocal('projects', next);
};

export const deleteProject = async (id: string): Promise<void> => {
  if (!isLocalUser()) {
    try {
      await databases.deleteDocument(DATABASE_ID, 'projects', id);
      return;
    } catch (e) {
      console.warn('Failed to delete cloud project, using local fallback:', e);
    }
  }

  const projects = await getLocal<Project[]>('projects', []);
  await setLocal('projects', projects.filter(p => p.id !== id));
};

export const getGoals = async (): Promise<Goal[]> => {
  if (isLocalUser()) return getLocal('goals', []);

  try {
    const res = await databases.listDocuments(DATABASE_ID, 'goals', [Query.limit(500)]);
    const goals = res.documents.map(d => ({
      id: d.$id,
      lifeAreaId: d.lifeAreaId,
      title: d.title,
      type: d.type ?? undefined,
      numericCurrent: d.numericCurrent ?? undefined,
      numericTarget: d.numericTarget ?? undefined,
      numericUnit: d.numericUnit ?? undefined,
      progress: d.progress ?? undefined,
      milestones: d.milestonesJson ? JSON.parse(d.milestonesJson) : undefined,
      why: d.why ?? undefined,
      targetDate: d.targetDate ?? undefined,
      status: d.status,
      completedAt: d.completedAt ?? undefined,
      createdAt: d.$createdAt,
    })) as Goal[];

    if (goals.length > 0) return goals;

    const localGoals = await getLocal<Goal[]>('goals', []);
    for (const goal of localGoals) {
      try {
        await databases.createDocument(DATABASE_ID, 'goals', goal.id, compact({
          lifeAreaId: goal.lifeAreaId,
          title: goal.title,
          type: goal.type,
          numericCurrent: goal.numericCurrent,
          numericTarget: goal.numericTarget,
          numericUnit: goal.numericUnit,
          progress: goal.progress,
          milestonesJson: goal.milestones ? JSON.stringify(goal.milestones) : undefined,
          why: goal.why,
          targetDate: goal.targetDate,
          status: goal.status,
          completedAt: goal.completedAt,
        }), getUserPerms());
      } catch {}
    }
    return localGoals;
  } catch (e) {
    console.warn('Failed to get cloud goals, using local fallback:', e);
    return getLocal('goals', []);
  }
};

export const addGoal = async (g: Omit<Goal, 'id' | 'createdAt'>): Promise<Goal> => {
  const goal: Goal = { ...g, id: genId(), createdAt: new Date().toISOString() };

  if (!isLocalUser()) {
    try {
      const doc = await databases.createDocument(DATABASE_ID, 'goals', goal.id, compact({
        lifeAreaId: g.lifeAreaId,
        title: g.title,
        type: g.type,
        numericCurrent: g.numericCurrent,
        numericTarget: g.numericTarget,
        numericUnit: g.numericUnit,
        progress: g.progress,
        milestonesJson: g.milestones ? JSON.stringify(g.milestones) : undefined,
        why: g.why,
        targetDate: g.targetDate,
        status: g.status,
        completedAt: g.completedAt,
      }), getUserPerms());
      return { ...goal, id: doc.$id, createdAt: doc.$createdAt };
    } catch (e) {
      console.warn('Failed to add cloud goal, using local fallback:', e);
    }
  }

  const goals = await getLocal<Goal[]>('goals', []);
  await setLocal('goals', [...goals, goal]);
  return goal;
};

export const updateGoal = async (id: string, updates: Partial<Goal>): Promise<void> => {
  if (!isLocalUser()) {
    try {
      const allowedKeys = [
        'lifeAreaId', 'title', 'type', 'numericCurrent', 'numericTarget', 
        'numericUnit', 'progress', 'milestones', 'why', 'targetDate', 
        'status', 'completedAt'
      ];
      const payload: any = {};
      for (const key of allowedKeys) {
          if (key in updates) {
              payload[key] = (updates as any)[key];
          }
      }
      if (payload.milestones) {
        payload.milestonesJson = JSON.stringify(payload.milestones);
        delete payload.milestones;
      }

      if (Object.keys(payload).length > 0) {
        await databases.updateDocument(DATABASE_ID, 'goals', id, payload);
      }
      return;
    } catch (e) {
      console.warn('Failed to update cloud goal, using local fallback:', e);
    }
  }

  const goals = await getLocal<Goal[]>('goals', []);
  const next = goals.map(g => g.id === id ? { ...g, ...updates } : g);
  await setLocal('goals', next);
};

export const deleteGoal = async (id: string): Promise<void> => {
  if (!isLocalUser()) {
    try {
      await databases.deleteDocument(DATABASE_ID, 'goals', id);
      return;
    } catch (e) {
      console.warn('Failed to delete cloud goal, using local fallback:', e);
    }
  }

  const goals = await getLocal<Goal[]>('goals', []);
  await setLocal('goals', goals.filter(g => g.id !== id));
};

export const getFocusSessions = async (): Promise<FocusSession[]> => {
  if (isLocalUser()) return getLocal('focusSessions', []);

  try {
    const res = await databases.listDocuments(DATABASE_ID, 'focus_sessions', [Query.limit(500), Query.orderDesc('startedAt')]);
    const sessions = res.documents.map(d => ({
      id: d.$id,
      taskId: d.taskId,
      startedAt: d.startedAt,
      endedAt: d.endedAt ?? undefined,
      plannedMin: d.plannedMin,
      actualMin: d.actualMin ?? undefined,
    })) as FocusSession[];

    if (sessions.length > 0) return sessions;

    const localSessions = await getLocal<FocusSession[]>('focusSessions', []);
    for (const session of localSessions) {
      try {
        await databases.createDocument(DATABASE_ID, 'focus_sessions', session.id, compact({
          taskId: session.taskId,
          startedAt: session.startedAt,
          endedAt: session.endedAt,
          plannedMin: session.plannedMin,
          actualMin: session.actualMin,
        }), getUserPerms());
      } catch {}
    }
    return localSessions;
  } catch (e) {
    console.warn('Failed to get cloud focus sessions, using local fallback:', e);
    return getLocal('focusSessions', []);
  }
};

export const addFocusSession = async (s: Omit<FocusSession, 'id'>): Promise<FocusSession> => {
  const session: FocusSession = { ...s, id: genId() };

  if (!isLocalUser()) {
    try {
      const doc = await databases.createDocument(DATABASE_ID, 'focus_sessions', session.id, compact({
        taskId: s.taskId,
        startedAt: s.startedAt,
        endedAt: s.endedAt,
        plannedMin: s.plannedMin,
        actualMin: s.actualMin,
      }), getUserPerms());
      return { ...session, id: doc.$id };
    } catch (e) {
      console.warn('Failed to add cloud focus session, using local fallback:', e);
      await enqueueOperation({ action: 'CREATE', collectionId: 'focus_sessions', documentId: session.id, payload: s });
    }
  }

  const sessions = await getLocal<FocusSession[]>('focusSessions', []);
  await setLocal('focusSessions', [...sessions, session]);
  return session;
};

export const updateFocusSession = async (id: string, updates: Partial<FocusSession>): Promise<void> => {
  if (!isLocalUser()) {
    try {
      const { id: _id, ...payload } = updates;
      await databases.updateDocument(DATABASE_ID, 'focus_sessions', id, compact(payload));
      return;
    } catch (e) {
      console.warn('Failed to update cloud focus session, using local fallback:', e);
      const { id: _id, ...payload } = updates;
      await enqueueOperation({ action: 'UPDATE', collectionId: 'focus_sessions', documentId: id, payload });
    }
  }

  const sessions = await getLocal<FocusSession[]>('focusSessions', []);
  const next = sessions.map(s => s.id === id ? { ...s, ...updates } : s);
  await setLocal('focusSessions', next);
};

export const deleteFocusSession = async (id: string): Promise<void> => {
  if (!isLocalUser()) {
    try {
      await databases.deleteDocument(DATABASE_ID, 'focus_sessions', id);
      return;
    } catch (e) {
      console.warn('Failed to delete cloud focus session, using local fallback:', e);
      await enqueueOperation({ action: 'DELETE', collectionId: 'focus_sessions', documentId: id });
    }
  }

  const sessions = await getLocal<FocusSession[]>('focusSessions', []);
  await setLocal('focusSessions', sessions.filter(s => s.id !== id));
};
export const getReviews = async (): Promise<Review[]> => {
  if (isLocalUser()) return getLocal('reviews', []);
  try {
    const res = await databases.listDocuments(DATABASE_ID, 'reviews', [Query.limit(500), Query.orderDesc('$createdAt')]);
    const reviews = res.documents.map(d => ({
        id: d.$id,
        type: d.type,
        date: d.date,
        periodStart: d.periodStart,
        periodEnd: d.periodEnd,
        title: d.title,
        atlasRecap: d.atlasRecap,
        journalContent: d.journalContent,
        aiAnalysis: d.aiAnalysis,
        status: d.status,
        mood: d.mood,
        // BUG 9 FIX: parse draftLessons and draftTasks instead of hardcoding []
        draftLessons: d.draftLessonsJson ? JSON.parse(d.draftLessonsJson) : [],
        draftTasks: d.draftTasksJson ? JSON.parse(d.draftTasksJson) : [],
        createdAt: d.$createdAt
    })) as Review[];
    const localReviews = await getLocal<Review[]>('reviews', []);
    const cloudIds = new Set(reviews.map(r => r.id));
    
    let updatedCloud = false;
    for (const r of localReviews) {
      if (!cloudIds.has(r.id)) {
        try {
          await databases.createDocument(DATABASE_ID, 'reviews', r.id, {
            type: r.type,
            date: r.date,
            periodStart: r.periodStart,
            periodEnd: r.periodEnd,
            title: r.title || '',
            atlasRecap: r.atlasRecap || '',
            journalContent: r.journalContent || '',
            aiAnalysis: r.aiAnalysis || '',
            status: r.status || 'approved',
            mood: r.mood || 3,
            draftLessonsJson: r.draftLessons?.length ? JSON.stringify(r.draftLessons) : null,
            draftTasksJson: r.draftTasks?.length ? JSON.stringify(r.draftTasks) : null,
          }, getUserPerms());
          reviews.push(r);
          updatedCloud = true;
        } catch (e) {
          console.warn('Failed to sync offline review to cloud:', e);
          reviews.push(r); // Keep it so it isn't lost from the UI
        }
      }
    }

    if (updatedCloud) {
      reviews.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }

    // Cache locally for offline access
    if (reviews.length > 0) await setLocal('reviews', reviews);
    return reviews;
  } catch (e) {
    console.warn('Offline: returning local review cache', e);
    return getLocal('reviews', []);
  }
};

export const addReview = async (r: Omit<Review, 'id' | 'createdAt'>): Promise<Review> => {
  const localId = genId();
  const now = new Date().toISOString();
  const localReview: Review = { ...r, id: localId, createdAt: now };

  // Write locally first (works offline)
  const cached = await getLocal<Review[]>('reviews', []);
  await setLocal('reviews', [localReview, ...cached]);

  if (!isLocalUser()) {
    const payload = {
        type: r.type,
        date: r.date,
        periodStart: r.periodStart,
        periodEnd: r.periodEnd,
        title: r.title || '',
        atlasRecap: r.atlasRecap || '',
        journalContent: r.journalContent || '',
        aiAnalysis: r.aiAnalysis || '',
        status: r.status || 'approved',
        mood: r.mood || 3,
        draftLessonsJson: r.draftLessons?.length ? JSON.stringify(r.draftLessons) : null,
        draftTasksJson: r.draftTasks?.length ? JSON.stringify(r.draftTasks) : null,
    };
    try {
      const doc = await databases.createDocument(DATABASE_ID, 'reviews', localId, payload, getUserPerms());
      const cloudReview: Review = { ...localReview, id: doc.$id, createdAt: doc.$createdAt };
      const all = await getLocal<Review[]>('reviews', []);
      await setLocal('reviews', all.map(rev => rev.id === localId ? cloudReview : rev));
      return cloudReview;
    } catch (e) {
      console.warn('Review saved locally, will sync to cloud when online:', e);
      await enqueueOperation({ action: 'CREATE', collectionId: 'reviews', documentId: localId, payload });
    }
  }

  return localReview;
};

export const updateReview = async (id: string, updates: Partial<Review>): Promise<void> => {
  // Update local cache immediately
  const cachedReviews = await getLocal<Review[]>('reviews', []);
  await setLocal('reviews', cachedReviews.map(r => r.id === id ? { ...r, ...updates } : r));

  if (!isLocalUser()) {
    const payload: any = {};
    if (updates.type !== undefined) payload.type = updates.type;
    if (updates.date !== undefined) payload.date = updates.date;
    if (updates.periodStart !== undefined) payload.periodStart = updates.periodStart;
    if (updates.periodEnd !== undefined) payload.periodEnd = updates.periodEnd;
    if (updates.title !== undefined) payload.title = updates.title;
    if (updates.atlasRecap !== undefined) payload.atlasRecap = updates.atlasRecap;
    if (updates.journalContent !== undefined) payload.journalContent = updates.journalContent;
    if (updates.aiAnalysis !== undefined) payload.aiAnalysis = updates.aiAnalysis;
    if (updates.status !== undefined) payload.status = updates.status;
    if (updates.mood !== undefined) payload.mood = updates.mood;
    // BUG 9 FIX: persist draftLessons and draftTasks to cloud
    if (updates.draftLessons !== undefined) payload.draftLessonsJson = updates.draftLessons.length ? JSON.stringify(updates.draftLessons) : null;
    if (updates.draftTasks !== undefined) payload.draftTasksJson = updates.draftTasks.length ? JSON.stringify(updates.draftTasks) : null;
    
    if (Object.keys(payload).length > 0) {
      try {
        await databases.updateDocument(DATABASE_ID, 'reviews', id, payload);
      } catch (e) {
        console.warn('Review update saved locally, will sync to cloud when online:', e);
        await enqueueOperation({ action: 'UPDATE', collectionId: 'reviews', documentId: id, payload });
      }
    }
  }
};

export const deleteReview = async (id: string): Promise<void> => {
  const cached = await getLocal<Review[]>('reviews', []);
  await setLocal('reviews', cached.filter(r => r.id !== id));

  if (!isLocalUser()) {
    try {
      await databases.deleteDocument(DATABASE_ID, 'reviews', id);
    } catch (e) {
      console.warn('Failed to delete review from cloud:', e);
      await enqueueOperation({ action: 'DELETE', collectionId: 'reviews', documentId: id });
    }
  }
};

export const getDailyPlan = async () => null;
export const saveDailyPlan = async () => {};

export const getDailyDirective = async (dateStr?: string): Promise<DailyDirective | null> => {
  try {
    const raw = await AsyncStorage.getItem(`@atlas:${_uid}:dailyDirectives_v2`);
    const history: Record<string, DailyDirective> = raw ? JSON.parse(raw) : {};
    
    // Fallback migration from V1
    if (Object.keys(history).length === 0) {
      const v1 = await AsyncStorage.getItem(`@atlas:${_uid}:dailyDirective`);
      if (v1) {
        const parsedV1 = JSON.parse(v1);
        history[parsedV1.date] = parsedV1;
      }
    }
    
    if (dateStr) {
      return history[dateStr] || null;
    }
    
    // Return today's by default
    const now = new Date();
    if (now.getHours() < 4) now.setDate(now.getDate() - 1);
    const todayStr = now.toISOString().split('T')[0];
    return history[todayStr] || null;
  } catch { return null; }
};

export const saveDailyDirective = async (d: DailyDirective) => {
  try {
    const raw = await AsyncStorage.getItem(`@atlas:${_uid}:dailyDirectives_v2`);
    const history: Record<string, DailyDirective> = raw ? JSON.parse(raw) : {};
    history[d.date] = d;
    await AsyncStorage.setItem(`@atlas:${_uid}:dailyDirectives_v2`, JSON.stringify(history));
  } catch (e) { console.error('Failed to save daily directive history', e); }
};

export const isSeeded = async () => {
    const val = await AsyncStorage.getItem(`@atlas:${_uid}:seeded`);
    return val === 'true';
};
export const markSeeded = async () => {
    await AsyncStorage.setItem(`@atlas:${_uid}:seeded`, 'true');
};

// ─── Habits ───────────────────────────────────────────────────
const parseHabitDocument = (d: any): Habit => {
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
    } as unknown as Habit;
};

export const getHabits = async (): Promise<Habit[]> => {
    if (isLocalUser()) return getLocal('habits', []);
    try {
        const res = await databases.listDocuments(DATABASE_ID, 'habits', [Query.limit(100)]);
        const habits = res.documents.map(parseHabitDocument);
        if (habits.length > 0) await setLocal('habits', habits);
        return habits;
    } catch (e) {
        console.warn('Offline: returning local habit cache', e);
        return getLocal('habits', []);
    }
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

    const localId = genId();
    const now = new Date().toISOString();
    const localHabit: Habit = { ...habit, id: localId, createdAt: now } as unknown as Habit;

    // Write locally first
    const cached = await getLocal<Habit[]>('habits', []);
    await setLocal('habits', [...cached, localHabit]);

    if (!isLocalUser()) {
        try {
            const doc = await databases.createDocument(DATABASE_ID, 'habits', localId, payload, getUserPerms());
            const cloudHabit = { ...localHabit, id: doc.$id, createdAt: doc.$createdAt } as unknown as Habit;
            const all = await getLocal<Habit[]>('habits', []);
            await setLocal('habits', all.map(h => h.id === localId ? cloudHabit : h));
            return cloudHabit;
        } catch (e) {
            console.warn('Habit saved locally, will sync to cloud when online:', e);
            await enqueueOperation({ action: 'CREATE', collectionId: 'habits', documentId: localId, payload });
        }
    }
    return localHabit;
};

export const updateHabit = async (id: string, updates: Partial<Habit>): Promise<void> => {
    let payload: any = { ...updates };
    
    // Use local cache for frequency merge (avoids cloud fetch, works offline)
    if (updates.frequency) {
        const cached = await getLocal<Habit[]>('habits', []);
        const current = cached.find(h => h.id === id);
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

    // Update local cache immediately
    const cachedHabits = await getLocal<Habit[]>('habits', []);
    await setLocal('habits', cachedHabits.map(h => h.id === id ? { ...h, ...updates } : h));

    if (!isLocalUser()) {
        try {
            await databases.updateDocument(DATABASE_ID, 'habits', id, payload);
        } catch (e) {
            console.warn('Habit update saved locally, will sync to cloud when online:', e);
            await enqueueOperation({ action: 'UPDATE', collectionId: 'habits', documentId: id, payload });
        }
    }
};

export const deleteHabit = async (id: string): Promise<void> => {
    // Remove habit and its logs from local cache first
    const cachedHabits = await getLocal<Habit[]>('habits', []);
    await setLocal('habits', cachedHabits.filter(h => h.id !== id));
    const cachedLogs = await getLocal<HabitLog[]>('habitLogs', []);
    await setLocal('habitLogs', cachedLogs.filter(l => l.habitId !== id));

    if (!isLocalUser()) {
        try {
            // Delete associated logs from cloud
            const logs = await getHabitLogs();
            const logsToDelete = logs.filter(l => l.habitId === id);
            for (const log of logsToDelete) {
                await deleteHabitLog(log.id);
            }
            await databases.deleteDocument(DATABASE_ID, 'habits', id);
        } catch (e) {
            console.warn('Failed to delete habit from cloud:', e);
            await enqueueOperation({ action: 'DELETE', collectionId: 'habits', documentId: id });
        }
    }
};

// ─── Habit Logs ───────────────────────────────────────────────
export const getHabitLogs = async (): Promise<HabitLog[]> => {
    if (isLocalUser()) return getLocal('habitLogs', []);
    try {
        const res = await databases.listDocuments(DATABASE_ID, 'habit_logs', [Query.limit(500), Query.orderDesc('date')]);
        const logs = res.documents.map(d => ({
            ...d,
            id: d.$id,
            createdAt: d.$createdAt
        })) as unknown as HabitLog[];
        if (logs.length > 0) await setLocal('habitLogs', logs);
        return logs;
    } catch (e) {
        console.warn('Offline: returning local habit log cache', e);
        return getLocal('habitLogs', []);
    }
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

    const localId = genId();
    const now = new Date().toISOString();
    const localLog: HabitLog = { ...log, id: localId, createdAt: now } as unknown as HabitLog;

    // Write locally first
    const cached = await getLocal<HabitLog[]>('habitLogs', []);
    await setLocal('habitLogs', [...cached, localLog]);

    if (!isLocalUser()) {
        try {
            const doc = await databases.createDocument(DATABASE_ID, 'habit_logs', localId, payload, getUserPerms());
            const cloudLog = { ...localLog, id: doc.$id, createdAt: doc.$createdAt } as unknown as HabitLog;
            const all = await getLocal<HabitLog[]>('habitLogs', []);
            await setLocal('habitLogs', all.map(l => l.id === localId ? cloudLog : l));
            return cloudLog;
        } catch (e) {
            console.warn('Habit log saved locally, will sync to cloud when online:', e);
            await enqueueOperation({ action: 'CREATE', collectionId: 'habit_logs', documentId: localId, payload });
        }
    }
    return localLog;
};

export const updateHabitLog = async (id: string, updates: Partial<HabitLog>): Promise<void> => {
    const payload: any = { ...updates };
    if (payload.id) delete payload.id;
    if (payload.createdAt) delete payload.createdAt;
    if (payload.completionStatus === 'done') payload.completionStatus = 'completed';
    
    await databases.updateDocument(DATABASE_ID, 'habit_logs', id, payload);
};

export const deleteHabitLog = async (id: string): Promise<void> => {
    const cached = await getLocal<HabitLog[]>('habitLogs', []);
    await setLocal('habitLogs', cached.filter(l => l.id !== id));
    if (!isLocalUser()) {
        try {
            await databases.deleteDocument(DATABASE_ID, 'habit_logs', id);
        } catch (e) {
            console.warn('Failed to delete habit log from cloud:', e);
            await enqueueOperation({ action: 'DELETE', collectionId: 'habit_logs', documentId: id });
        }
    }
};

// ─── Custom API Settings ───────────────────────────────────────
export interface CustomApiKeys {
  omniRouteUrl?: string;
  useLocalLLM?: boolean;
  localModelName?: string;
  localServerUrl?: string;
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
    'lifeAreas', 'chatMessages', 'projects', 'goals', 'reviews', 'dailyDirective', 'dailyDirectives_v2', 'seeded', 'focusSessions'
  ];
  for (const k of keysToClear) {
    await AsyncStorage.removeItem(`@atlas:${_uid}:${k}`);
  }

  // Clear Appwrite Collections
  const collections = ['tags', 'tasks', 'captures', 'memories', 'habits', 'habit_logs', 'life_areas', 'projects', 'goals', 'focus_sessions', 'reviews'];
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

// ─── Living Intelligence System Collections (Local First) ─────────
import type { IntelligenceArtifact, GraphEdge, ProcessingJob, ConversationState, WorkspaceOverview } from '@/types/atlas';

export const getIntelligenceArtifacts = async (): Promise<IntelligenceArtifact[]> => {
  if (isLocalUser()) return getLocal('intelligenceArtifacts', []);
  try {
    const res = await databases.listDocuments(DATABASE_ID, 'intelligence_artifacts', [Query.limit(100), Query.orderDesc('$createdAt')]);
    const items = res.documents.map(d => ({ ...d, id: d.$id, createdAt: d.$createdAt, updatedAt: d.$updatedAt })) as unknown as IntelligenceArtifact[];
    await setLocal('intelligenceArtifacts', items);
    return items;
  } catch { return getLocal('intelligenceArtifacts', []); }
};
export const addIntelligenceArtifact = async (a: Omit<IntelligenceArtifact, 'id' | 'createdAt' | 'updatedAt'>): Promise<IntelligenceArtifact> => {
  if (isLocalUser()) {
    const now = new Date().toISOString();
    const artifact = { ...a, id: genId(), createdAt: now, updatedAt: now } as IntelligenceArtifact;
    const items = await getLocal<IntelligenceArtifact[]>('intelligenceArtifacts', []);
    await setLocal('intelligenceArtifacts', [...items, artifact]);
    return artifact;
  }
  const payload = compact(a);
  const doc = await databases.createDocument(DATABASE_ID, 'intelligence_artifacts', genId(), payload, getUserPerms());
  return { ...a, id: doc.$id, createdAt: doc.$createdAt, updatedAt: doc.$updatedAt } as unknown as IntelligenceArtifact;
};
export const updateIntelligenceArtifact = async (id: string, updates: Partial<IntelligenceArtifact>): Promise<void> => {
  if (isLocalUser()) {
    const items = await getLocal<IntelligenceArtifact[]>('intelligenceArtifacts', []);
    const next = items.map(a => a.id === id ? { ...a, ...updates, updatedAt: new Date().toISOString() } : a);
    await setLocal('intelligenceArtifacts', next);
    return;
  }
  await databases.updateDocument(DATABASE_ID, 'intelligence_artifacts', id, compact(updates));
};

export const getGraphEdges = async (): Promise<GraphEdge[]> => {
  if (isLocalUser()) return getLocal('graphEdges', []);
  try {
    const res = await databases.listDocuments(DATABASE_ID, 'graph_edges', [Query.limit(100), Query.orderDesc('$createdAt')]);
    const items = res.documents.map(d => ({ ...d, id: d.$id, createdAt: d.$createdAt, updatedAt: d.$updatedAt })) as unknown as GraphEdge[];
    await setLocal('graphEdges', items);
    return items;
  } catch { return getLocal('graphEdges', []); }
};
export const addGraphEdge = async (e: Omit<GraphEdge, 'id' | 'createdAt' | 'updatedAt'>): Promise<GraphEdge> => {
  if (isLocalUser()) {
    const now = new Date().toISOString();
    const edge = { ...e, id: genId(), createdAt: now, updatedAt: now } as GraphEdge;
    const edges = await getLocal<GraphEdge[]>('graphEdges', []);
    await setLocal('graphEdges', [...edges, edge]);
    return edge;
  }
  const payload = compact(e);
  const doc = await databases.createDocument(DATABASE_ID, 'graph_edges', genId(), payload, getUserPerms());
  return { ...e, id: doc.$id, createdAt: doc.$createdAt, updatedAt: doc.$updatedAt } as unknown as GraphEdge;
};
export const updateGraphEdge = async (id: string, updates: Partial<GraphEdge>): Promise<void> => {
  if (isLocalUser()) {
    const edges = await getLocal<GraphEdge[]>('graphEdges', []);
    const next = edges.map(e => e.id === id ? { ...e, ...updates, updatedAt: new Date().toISOString() } : e);
    await setLocal('graphEdges', next);
    return;
  }
  await databases.updateDocument(DATABASE_ID, 'graph_edges', id, compact(updates));
};

export const getProcessingJobs = async (): Promise<ProcessingJob[]> => {
  if (isLocalUser()) return getLocal('processingJobs', []);
  try {
    const res = await databases.listDocuments(DATABASE_ID, 'processing_jobs', [Query.limit(100), Query.orderDesc('$createdAt')]);
    const items = res.documents.map(d => ({ ...d, id: d.$id, createdAt: d.$createdAt, updatedAt: d.$updatedAt })) as unknown as ProcessingJob[];
    await setLocal('processingJobs', items);
    return items;
  } catch { return getLocal('processingJobs', []); }
};
export const addProcessingJob = async (j: Omit<ProcessingJob, 'id' | 'createdAt' | 'updatedAt'>): Promise<ProcessingJob> => {
  if (isLocalUser()) {
    const now = new Date().toISOString();
    const job = { ...j, id: genId(), createdAt: now, updatedAt: now } as ProcessingJob;
    const jobs = await getLocal<ProcessingJob[]>('processingJobs', []);
    await setLocal('processingJobs', [...jobs, job]);
    return job;
  }
  const payload = compact(j);
  const doc = await databases.createDocument(DATABASE_ID, 'processing_jobs', genId(), payload, getUserPerms());
  return { ...j, id: doc.$id, createdAt: doc.$createdAt, updatedAt: doc.$updatedAt } as unknown as ProcessingJob;
};
export const updateProcessingJob = async (id: string, updates: Partial<ProcessingJob>): Promise<void> => {
  if (isLocalUser()) {
    const jobs = await getLocal<ProcessingJob[]>('processingJobs', []);
    const next = jobs.map(j => j.id === id ? { ...j, ...updates, updatedAt: new Date().toISOString() } : j);
    await setLocal('processingJobs', next);
    return;
  }
  await databases.updateDocument(DATABASE_ID, 'processing_jobs', id, compact(updates));
};

export const getConversationState = async (threadId: string): Promise<ConversationState | null> => {
  if (isLocalUser()) return getLocal(`conversationState:${threadId}`, null);
  try {
    const res = await databases.listDocuments(DATABASE_ID, 'conversation_state', [Query.equal('threadId', threadId), Query.limit(1)]);
    if (res.documents.length > 0) {
      const d = res.documents[0];
      const state = { ...d, id: d.$id, createdAt: d.$createdAt, updatedAt: d.$updatedAt, currentEntities: d.currentEntitiesJson ? JSON.parse(d.currentEntitiesJson) : [] } as unknown as ConversationState;
      await setLocal(`conversationState:${threadId}`, state);
      return state;
    }
    return getLocal(`conversationState:${threadId}`, null);
  } catch { return getLocal(`conversationState:${threadId}`, null); }
};
export const saveConversationState = async (state: ConversationState): Promise<void> => {
  if (isLocalUser()) {
    state.updatedAt = new Date().toISOString();
    await setLocal(`conversationState:${state.threadId}`, state);
    return;
  }
  const payload = {
    threadId: state.threadId,
    currentEntitiesJson: JSON.stringify(state.currentEntities || []),
    pendingIntent: state.pendingIntent || null,
    pendingAction: state.pendingAction || null
  };
  try {
    const res = await databases.listDocuments(DATABASE_ID, 'conversation_state', [Query.equal('threadId', state.threadId), Query.limit(1)]);
    if (res.documents.length > 0) {
      await databases.updateDocument(DATABASE_ID, 'conversation_state', res.documents[0].$id, compact(payload));
    } else {
      await databases.createDocument(DATABASE_ID, 'conversation_state', genId(), compact(payload), getUserPerms());
    }
  } catch (e) {
    console.error('Failed to save conversation state to cloud', e);
  }
  await setLocal(`conversationState:${state.threadId}`, state);
};

export const getWorkspaceOverview = async (): Promise<WorkspaceOverview> => {
  const goals = await getGoals();
  const projects = await getProjects();
  const tasks = await getTasks();
  const areas = await getLifeAreas();
  const artifacts = await getIntelligenceArtifacts();
  const allReviews = await getReviews();
  const allFocus = await getFocusSessions();
  
  const threeDaysAgoObj = new Date();
  threeDaysAgoObj.setDate(threeDaysAgoObj.getDate() - 3);
  const threeDaysIsoStr = threeDaysAgoObj.toISOString().split('T')[0];
  
  const recentJournals = allReviews.filter(r => r.date >= threeDaysIsoStr).slice(0, 5);
  const recentFocusSessions = allFocus.filter(f => {
     const d = f.endedAt || f.startedAt || '';
     return d >= threeDaysIsoStr;
  });

  const activeGoals = goals.filter(g => g.status === 'active');
  const activeProjects = projects.filter(p => p.status === 'active');
  const today = new Date().toISOString().split('T')[0];
  
  const todayTasks = tasks.filter(t => t.status !== 'done' && (!t.scheduledFor || t.scheduledFor.startsWith(today)));
  const overdueTasks = tasks.filter(t => t.status !== 'done' && t.scheduledFor && t.scheduledFor < today);
  
  const recentCommitments = artifacts
    .filter(a => a.artifactType === 'commitment' && (!a.supersededBy))
    .sort((a,b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 10);
    
  const currentBlockers = artifacts
    .filter(a => a.artifactType === 'blocker' && (!a.supersededBy))
    .sort((a,b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 10);

  return {
    activeGoalsCount: activeGoals.length,
    activeProjectsCount: activeProjects.length,
    todayTasksCount: todayTasks.length,
    overdueTasksCount: overdueTasks.length,
    blockedTasksCount: currentBlockers.length,
    lifeAreaStates: areas.map(a => ({ name: a.name, state: a.state, momentum: a.momentum })),
    recentCommitments,
    currentBlockers,
    lastUpdated: new Date().toISOString()
  };
};

export const getDailyFocusGoal = async (): Promise<number> => {
  return await getLocal<number>('dailyFocusGoal', 180); // default to 180 mins
};

export const setDailyFocusGoal = async (minutes: number): Promise<void> => {
  await setLocal<number>('dailyFocusGoal', minutes);
};

export const getDayStartTime = async (): Promise<string> => {
  return await getLocal<string>('dayStartTime', '04:00 AM');
};

export const setDayStartTime = async (time: string): Promise<void> => {
  await setLocal<string>('dayStartTime', time);
};

export const getDayEndTime = async (): Promise<string> => {
  return await getLocal<string>('dayEndTime', '10:00 PM');
};

export const setDayEndTime = async (time: string): Promise<void> => {
  await setLocal<string>('dayEndTime', time);
};
