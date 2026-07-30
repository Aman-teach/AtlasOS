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
  subtasksJson?: string;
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
  status: 'active' | 'completed' | 'paused' | 'achieved' | 'planning' | 'in_progress' | 'blocked' | 'on_hold';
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
  updatedAt?: string;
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

export interface DraftTask {
  id: string;
  title: string;
  priority?: TaskPriority;
  lifeAreaId?: string;
  estimateMin?: number;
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
  draftTasks: DraftTask[];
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
  goodMorning?: string;
  weekAhead?: string[];
  topThingsToDo?: string[];
  bigRocksAndRisks?: string[];
  relationshipsAndEnergy?: string[];
  memorableMoments?: string[];
  read: boolean;
  directive?: string;
  patterns?: string[];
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

// ─── Living Intelligence System (V1 Expansion) ─────────────────

export type ArtifactType = 'summary' | 'idea' | 'decision' | 'lesson' | 'insight' | 'blocker' | 'commitment' | 'state_signal';

export interface IntelligenceArtifact {
  id: string;
  sourceType: 'transcript' | 'conversation' | 'reflection' | 'manual';
  sourceId: string;
  artifactType: ArtifactType;
  content: string;
  structuredData?: any;
  importance: number; // 0-100
  urgency: number; // 0-100
  readiness: number; // 0-100
  confidence: number; // 0-100
  validFrom?: string;
  validUntil?: string;
  supersededBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GraphEdge {
  id: string;
  fromType: string;
  fromId: string;
  toType: string;
  toId: string;
  relationshipType: string; // e.g., 'belongs_to', 'supports', 'relates_to', 'derived_from'
  confidence: number; // 0-100
  status: 'suggested' | 'approved' | 'rejected' | 'active' | 'superseded';
  reason?: string;
  evidenceIds?: string[];
  createdBy: 'user' | 'system' | 'ai';
  createdAt: string;
  updatedAt: string;
}

export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'retrying';

export interface ProcessingJob {
  id: string;
  sourceType: string;
  sourceId: string;
  jobType: string;
  status: JobStatus;
  currentStage: string;
  attemptCount: number;
  errorCode?: string;
  errorMessage?: string;
  idempotencyKey?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationState {
  id: string;
  threadId: string;
  currentEntities: { type: string; id: string }[];
  lastToolResults?: any;
  pendingIntent?: string;
  pendingAction?: string;
  updatedAt: string;
}

export interface WorkspaceOverview {
  activeGoalsCount: number;
  activeProjectsCount: number;
  todayTasksCount: number;
  overdueTasksCount: number;
  blockedTasksCount: number;
  lifeAreaStates: { name: string; state: string; momentum: number }[];
  recentCommitments: IntelligenceArtifact[];
  currentBlockers: IntelligenceArtifact[];
  lastUpdated: string;
  recentJournals?: any[];
  recentFocusSessions?: any[];
}
