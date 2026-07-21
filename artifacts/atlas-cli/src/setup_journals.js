import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const envStr = fs.readFileSync(path.join(ROOT, '.env'), 'utf8');
const env = envStr.split('\n').reduce((acc, l) => {
  const [k, v] = l.split('=');
  if (k && v) acc[k.trim()] = v.trim();
  return acc;
}, {});

const BASE_URL = env.APPWRITE_ENDPOINT;
const PROJECT = env.APPWRITE_PROJECT_ID;
const DB = env.APPWRITE_DATABASE_ID;
const KEY = env.APPWRITE_API_KEY;

const HEADERS = {
    'Content-Type': 'application/json',
    'X-Appwrite-Project': PROJECT,
    'X-Appwrite-Key': KEY
};

const delay = ms => new Promise(res => setTimeout(res, ms));

async function createCollection(id, name) {
    const res = await fetch(`${BASE_URL}/databases/${DB}/collections`, {
        method: 'POST',
        headers: HEADERS,
        body: JSON.stringify({
            collectionId: id,
            name: name,
            permissions: ['read("any")', 'create("any")', 'update("any")', 'delete("any")'],
            documentSecurity: false
        })
    });
    
    if (!res.ok) {
        const txt = await res.text();
        if (txt.includes('already exists')) {
          console.log(`Collection ${id} already exists.`);
          return true;
        }
        console.error(`Failed to create collection ${id}:`, txt);
        return false;
    }
    console.log(`Created collection ${id}.`);
    await delay(1000);
    return true;
}

async function createAttr(colId, type, key, required, size = null) {
    const body = { key, required };
    if (size !== null) body.size = size;

    const res = await fetch(`${BASE_URL}/databases/${DB}/collections/${colId}/attributes/${type}`, {
        method: 'POST',
        headers: HEADERS,
        body: JSON.stringify(body)
    });

    if (!res.ok) {
        const text = await res.text();
        if (!text.includes('already exists')) {
            console.error(`  Failed attr ${key}:`, text);
        } else {
            console.log(`  Attribute ${key} already exists.`);
        }
    } else {
        console.log(`  Added attribute ${key}.`);
        await delay(500);
    }
}

async function run() {
    const ok = await createCollection('journals', 'Journals');
    if (!ok) return;
    
    await createAttr('journals', 'string', 'type', true, 50); // daily, weekly, monthly
    await createAttr('journals', 'string', 'content', true, 5000); // the brain dump
    await createAttr('journals', 'string', 'qaLog', false, 10000); // JSON array of Q&A
    await createAttr('journals', 'string', 'summary', false, 1000);
    console.log('✅ Done!');
}

run();
