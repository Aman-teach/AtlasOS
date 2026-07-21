import { listDocs, createDoc, patchDoc, deleteDoc, getConfig } from '../api.js';

/**
 * Saves a new semantic, procedural, or preference memory.
 * Appwrite collection: 'memories'
 */
export async function remember(type, subject, content, sourceBlockId = null) {
  const data = {
    type, // Some schemas expect type
    memory_type: type, // Some schemas expect memory_type
    subject,
    content,
    valid_from: new Date().toISOString(),
    mode: 'manual',
    importance: 5,
    confidence: 0.95, // High confidence for explicit remembers
    status: 'active',
    source_block_ids: sourceBlockId ? [sourceBlockId] : []
  };
  
  return createDoc('memories', data);
}

/**
 * Retrieves active memories matching a certain type and subject.
 */
export async function recall(type, subjectKeywords) {
  // Appwrite queries
  let queries = [`equal("status", "active")`];
  if (type) {
    queries.push(`equal("type", "${type}")`);
  }
  // In Appwrite, querying by full text search or array contains might depend on index.
  // We'll fetch active ones and filter locally if complex.
  const docs = await listDocs('memories', queries);
  
  if (!subjectKeywords) return docs;
  
  const keywords = subjectKeywords.toLowerCase().split(' ');
  return docs.filter(doc => {
    const text = (doc.subject + ' ' + doc.content).toLowerCase();
    return keywords.some(kw => text.includes(kw));
  });
}

/**
 * Deactivates a memory without deleting it (preserving history).
 */
export async function forget(memoryId) {
  return patchDoc('memories', memoryId, {
    status: 'inactive',
    valid_to: new Date().toISOString()
  });
}

/**
 * Logs an episodic event.
 * Appwrite collection: 'episodes'
 */
export async function logEpisode(summary, projects = [], people = [], sourceBlockId = null) {
  const data = {
    summary,
    occurred_at: new Date().toISOString(),
    projects,
    people,
    source_blocks: sourceBlockId ? [sourceBlockId] : []
  };
  
  return createDoc('episodes', data);
}

/**
 * Stores or updates an actionable item.
 * Appwrite collection: 'actions' (we could reuse 'tasks' if they map 1:1, but the plan separates them)
 */
export async function logAction(description, project, dueAt = null, sourceBlockId = null) {
  const data = {
    description,
    project,
    status: 'open',
    due_at: dueAt,
    source_block_id: sourceBlockId
  };
  
  return createDoc('actions', data);
}
