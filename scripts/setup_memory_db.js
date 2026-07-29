import fs from 'node:fs';
import path from 'node:path';

// Load env from artifacts/atlas-cli/.env
const envPath = path.join(process.cwd(), 'artifacts', 'atlas-cli', '.env');
const envStr = fs.readFileSync(envPath, 'utf8');
const env = {};
for (const line of envStr.split('\n')) {
    if (line.trim() && !line.startsWith('#')) {
        const [k, ...v] = line.split('=');
        if (k && v.length > 0) {
           let val = v.join('=').trim();
           if (val.startsWith('"') && val.endsWith('"')) val = val.slice(1, -1);
           env[k.trim()] = val;
        }
    }
}

const PROJECT = env['APPWRITE_PROJECT_ID'];
// Using the admin key from setup_db.js which has collections.write scope
const KEY = 'standard_9f3f64b1893c5620065e399b5b33410c64a60b1629b4f6fe93e48d5dbe2fc0975e09d4f5e7312b7a94b1573992b969a5b3ffe8a513150ef84aa72d804826e02b03018a3e61116663605ea14ec73970078c98ed596d3e8136bc8afe7a26c5a5029c4a50b5a90994bc40cc6dde728c99c1b602369fd375171b4f9b5a30323b8f8c';
const DB = env['APPWRITE_DATABASE_ID'];
const BASE_URL = env['APPWRITE_ENDPOINT']?.replace(/\/$/, '');

const HEADERS = {
    'Content-Type': 'application/json',
    'X-Appwrite-Project': PROJECT,
    'X-Appwrite-Key': KEY
};

const delay = ms => new Promise(res => setTimeout(res, ms));

async function createCollection(id, name) {
    console.log(`Checking collection ${id}...`);
    const checkRes = await fetch(`${BASE_URL}/databases/${DB}/collections/${id}`, { headers: HEADERS });
    if (checkRes.ok) {
        console.log(`Collection ${id} already exists.`);
        return;
    }

    console.log(`Creating collection ${id}...`);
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
        console.error(`Failed to create collection ${id}:`, await res.text());
        throw new Error('Failed to create collection');
    }
    console.log(`Created collection ${id}. Waiting a moment...`);
    await delay(1500); 
}

async function createAttr(colId, type, key, required, size = null, isArray = false) {
    console.log(`  Adding attribute ${key}...`);
    const body = { key, required, array: isArray };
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
        await delay(1000); 
    }
}

async function run() {
    try {
        console.log(`Connecting to Appwrite at ${BASE_URL}...`);
        
        // Memories
        await createCollection('memories', 'Atlas Memories');
        await createAttr('memories', 'string', 'memory_type', true, 50);
        await createAttr('memories', 'string', 'subject', true, 200);
        await createAttr('memories', 'string', 'content', true, 5000);
        await createAttr('memories', 'string', 'valid_from', false, 50);
        await createAttr('memories', 'string', 'valid_to', false, 50);
        await createAttr('memories', 'float', 'confidence', false);
        await createAttr('memories', 'float', 'importance', false);
        await createAttr('memories', 'string', 'status', true, 50);
        await createAttr('memories', 'string', 'source_block_ids', false, 100, true); // Array
        await createAttr('memories', 'string', 'supersedes_id', false, 50);

        // Episodes
        await createCollection('episodes', 'Atlas Episodes');
        await createAttr('episodes', 'string', 'summary', true, 5000);
        await createAttr('episodes', 'string', 'occurred_at', true, 50);
        await createAttr('episodes', 'string', 'projects', false, 100, true);
        await createAttr('episodes', 'string', 'people', false, 100, true);
        await createAttr('episodes', 'string', 'source_blocks', false, 100, true);

        // Actions
        await createCollection('actions', 'Atlas Actions');
        await createAttr('actions', 'string', 'description', true, 1000);
        await createAttr('actions', 'string', 'project', false, 100);
        await createAttr('actions', 'string', 'status', true, 50);
        await createAttr('actions', 'string', 'due_at', false, 50);
        await createAttr('actions', 'string', 'source_block_id', false, 100);
        await createAttr('actions', 'string', 'completed_at', false, 50);

        // Obsidian Blocks
        await createCollection('obsidian_blocks', 'Obsidian Blocks');
        await createAttr('obsidian_blocks', 'string', 'block_id', true, 100);
        await createAttr('obsidian_blocks', 'string', 'file_path', true, 200);
        await createAttr('obsidian_blocks', 'string', 'heading_path', false, 500, true);
        await createAttr('obsidian_blocks', 'string', 'text', true, 5000);
        await createAttr('obsidian_blocks', 'string', 'block_type', true, 50);
        await createAttr('obsidian_blocks', 'string', 'content_hash', false, 100);

        console.log('\n✅ Successfully built Memory schemas in Appwrite!');
    } catch (e) {
        console.error('Fatal error:', e);
    }
}

run();
