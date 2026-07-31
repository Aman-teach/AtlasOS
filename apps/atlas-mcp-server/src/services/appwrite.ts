import { Client, Databases, ID, Query } from "node-appwrite";
import "dotenv/config";

// ─── Appwrite Client ──────────────────────────────────────────────────────────

const client = new Client()
  .setEndpoint(process.env.APPWRITE_ENDPOINT ?? "https://sgp.cloud.appwrite.io/v1")
  .setProject(process.env.APPWRITE_PROJECT_ID ?? "6a4b75b7003d538d3d92")
  .setKey(process.env.APPWRITE_API_KEY ?? "");

export const db = new Databases(client);
export const DATABASE_ID = "atlas_os_db";
export { ID, Query };

// ─── Collection IDs ───────────────────────────────────────────────────────────

export const COLLECTIONS = {
  TASKS: "tasks",
  HABITS: "habits",
  HABIT_LOGS: "habit_logs",
  LIFE_AREAS: "life_areas",
  TAGS: "tags",
  GOALS: "goals",
  PROJECTS: "projects",
  FOCUS_SESSIONS: "focus_sessions",
  CAPTURES: "captures",
} as const;

// ─── Generic Helpers ──────────────────────────────────────────────────────────

/**
 * List documents from a collection with optional Appwrite Query filters.
 */
export async function listDocuments(
  collectionId: string,
  queries: string[] = [Query.limit(100)]
) {
  return db.listDocuments(DATABASE_ID, collectionId, queries);
}

/**
 * Get a single document by ID.
 */
export async function getDocument(collectionId: string, documentId: string) {
  return db.getDocument(DATABASE_ID, collectionId, documentId);
}

/**
 * Create a new document with a unique ID.
 */
export async function createDocument(
  collectionId: string,
  data: Record<string, unknown>
) {
  return db.createDocument(DATABASE_ID, collectionId, ID.unique(), data);
}

/**
 * Update an existing document by ID.
 */
export async function updateDocument(
  collectionId: string,
  documentId: string,
  data: Record<string, unknown>
) {
  return db.updateDocument(DATABASE_ID, collectionId, documentId, data);
}
