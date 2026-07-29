import { C } from './utils.js';

let cfg;

export function initApi(config) {
  cfg = config;
}

export function getConfig() {
  return cfg;
}

export async function request(url, init = {}) {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'X-Appwrite-Project': cfg.projectId,
      'X-Appwrite-Key': cfg.apiKey,
      ...(init.headers || {}),
    },
  });
  if (!res.ok) {
    const text = await res.text();
    console.error(`\n${C.red}API Error (${res.status}):${C.reset} ${text}\n`);
    throw new Error(`${res.status} ${text}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

export function compact(obj) {
  const clean = {};
  for (const k in obj) {
    if (obj[k] !== undefined && obj[k] !== null) {
      clean[k] = obj[k];
    }
  }
  return clean;
}

export async function listDocs(collection, queries = []) {
  let url = `${cfg.endpoint}/databases/${cfg.databaseId}/collections/${collection}/documents`;
  if (queries.length > 0) {
    const queryParams = queries.map(q => {
      const m = q.match(/^(\w+)\((.*)\)$/);
      if (m) {
        const [, method, args] = m;
        const values = args.split(',').map(a => {
          a = a.trim();
          if (/^\d+$/.test(a)) return parseInt(a, 10);
          if (a.startsWith('"') && a.endsWith('"')) return a.slice(1, -1);
          if (a.startsWith("'") && a.endsWith("'")) return a.slice(1, -1);
          return a;
        });
        return `queries[]=${encodeURIComponent(JSON.stringify({ method, values }))}`;
      }
      return `queries[]=${encodeURIComponent(q)}`;
    }).join('&');
    url += '?' + queryParams;
  }
  const json = await request(url);
  return json.documents || [];
}

export async function createDoc(collection, data) {
  const url = `${cfg.endpoint}/databases/${cfg.databaseId}/collections/${collection}/documents`;
  const permissions = cfg.userId ? [
    `read("user:${cfg.userId}")`,
    `update("user:${cfg.userId}")`,
    `delete("user:${cfg.userId}")`
  ] : undefined;
  
  const payload = compact({ documentId: 'unique()', data: compact(data), permissions });
  return request(url, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function patchDoc(collection, id, data) {
  const url = `${cfg.endpoint}/databases/${cfg.databaseId}/collections/${collection}/documents/${id}`;
  return request(url, {
    method: 'PATCH',
    body: JSON.stringify({ data: compact(data) }),
  });
}

export async function deleteDoc(collection, id) {
  const url = `${cfg.endpoint}/databases/${cfg.databaseId}/collections/${collection}/documents/${id}`;
  return request(url, {
    method: 'DELETE',
  });
}

// Caching layer for fast CLI responses
const cache = new Map();

export async function getUserPrefs() {
  const url = `${cfg.endpoint}/users/${cfg.userId}/prefs`;
  return request(url);
}

export async function getLifeAreas() {
  if (cache.has('life_areas')) return cache.get('life_areas');
  const docs = await listDocs('life_areas', ['limit(100)']).catch(() => []);
  const map = new Map(docs.map((d) => [d.$id, d.name]));
  cache.set('life_areas', map);
  return map;
}

export async function getTags() {
  if (cache.has('tags')) return cache.get('tags');
  const docs = await listDocs('tags', ['limit(500)']).catch(() => []);
  cache.set('tags', docs);
  return docs;
}
