export type LifeAreaName = 'Business' | 'Craft' | 'Health' | 'Mind' | 'Learning';
export type LifeAreaState = 'momentum' | 'attention' | 'neglect';

export interface LifeArea {
  id: string;
  name: LifeAreaName;
  state: LifeAreaState;
  momentum: number; // 0-100
  level?: number;
  xp?: number;
  goalCount: number;
  tasksDoneToday: number;
}

export type TaskStatus = 'todo' | 'doing' | 'done';
export type TaskPriority = 'high' | 'medium' | 'low';
export type RecurrenceRule = 'daily' | 'weekly' | 'monthly' | 'none';

export interface Task {
  id: string;
  projectId?: string;
  lifeAreaId?: string;
  tagIds?: string[];
  title: string;
  notes?: string;
  status: TaskStatus;
  priority: TaskPriority;
  leverageScore: number; // 0-100
  estimateMin?: number;
  defaultFocusMin?: number;
  sessionCount?: number;
  sessionDurationMin?: number;
  accumulatedFocusMin?: number;
  dueDate?: string;
  scheduledFor?: string;
  dependsOn?: string[];
  sourceCaptureId?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
  recurrenceRule?: RecurrenceRule;
  reminderTime?: string;
  reminderNotificationId?: string;
}

export interface Project {
  id: string;
  goalId?: string;
  lifeAreaId?: string;
  title: string;
  description?: string;
  dueDate?: string;
  reminderTime?: string;
  status: 'active' | 'completed' | 'paused' | 'achieved';
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Tag {
  id: string;
  name: string;
  color: string;
  createdAt: string;
}

export interface Goal {
  id: string;
  lifeAreaId: string;
  title: string;
  type?: 'boolean' | 'numeric';
  numericCurrent?: number;
  numericTarget?: number;
  numericUnit?: string;
  progress?: number;
  milestones?: unknown[];
  why?: string;
  targetDate?: string;
  status: 'active' | 'completed' | 'paused' | 'achieved';
  completedAt?: string;
  createdAt: string;
}

export type CaptureStatus = 'raw' | 'processing' | 'processed' | 'reviewed' | 'done';
export type CaptureType = 'text' | 'voice' | 'image';

export interface ExtractedTask {
  title: string;
  priority?: TaskPriority;
  notes?: string;
  estimateMin?: number;
  lifeAreaId?: string;
}

export interface ExtractedMemory {
  type: MemoryType;
  content: string;
  tags?: string[];
  importance?: number;
}

export interface Capture {
  id: string;
  rawText?: string;
  transcript?: string;
  type: CaptureType;
  status: CaptureStatus;
  summary?: string;
  extractedTasks?: ExtractedTask[];
  extractedMemories?: ExtractedMemory[];
  createdAt: string;
}

export type MemoryType = 'idea' | 'decision' | 'lesson' | 'insight';
export type MemoryMode = 'working' | 'project' | 'longterm' | 'identity';

export interface Memory {
  id: string;
  type: MemoryType;
  content: string;
  tags: string[];
  mode: MemoryMode;
  importance: number; // 0-100
  sourceCaptureId?: string;
  createdAt: string;
}

export interface FocusSession {
  id: string;
  taskId: string;
  startedAt: string;
  endedAt?: string;
  plannedMin: number;
  actualMin?: number;
}

export type ReviewType = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface DraftLesson {
  id: string;
  content: string;
}

export interface DraftGoal {
  id: string;
  title: string;
  lifeAreaId?: string;
}

export interface Review {
  id: string;
  type: ReviewType;
  date: string; // YYYY-MM-DD
  periodStart: string; // YYYY-MM-DD
  periodEnd: string; // YYYY-MM-DD
  title?: string;
  atlasRecap: string;
  journalContent: string;
  aiAnalysis?: string;
  draftLessons: DraftLesson[];
  draftGoals: DraftGoal[];
  status: 'draft' | 'approved';
  mood?: number; // 1-5
  createdAt: string;
}

export interface JournalEntry {
  id: string;
  date: string; // YYYY-MM-DD
  content: string;
  mood?: number; // 1-5
  linkedMemoryIds: string[];
  createdAt: string;
}

export interface DailyPlan {
  id: string;
  date: string; // YYYY-MM-DD
  taskIds: string[];
  protectItem?: string;
  dropItem?: string;
  atlasNote?: string;
  generatedAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'atlas';
  content: string;
  timestamp: string;
}

export interface AtlasBrief {
  content: string;
  observations: string[];
  date: string;
}

export interface DailyDirective {
  date: string; // YYYY-MM-DD
  directive: string;
  patterns: string[];
  read: boolean;
}

export interface UnderstandResult {
  summary: string;
  tasks: ExtractedTask[];
  memories: ExtractedMemory[];
}

export interface Habit {
  id: string;
  habitName: string;
  description?: string;
  frequency: string;
  habitType?: 'build' | 'quit';
  durationMinutes?: number;
  Color?: string;
  lifeAreaId?: string;
  status?: string;
  createdAt: string;
}

export interface HabitLog {
  id: string;
  habitId: string;
  date: string;
  completionStatus?: string;
  status?: string;
  actualDurationMinutes?: number;
  motivationLevel?: number;
  notes?: string;
  mood?: number;
  createdAt: string;
}





