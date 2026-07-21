import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// Load config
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
// We use the admin key so we can write bulk data easily
const KEY = 'standard_9f3f64b1893c5620065e399b5b33410c64a60b1629b4f6fe93e48d5dbe2fc0975e09d4f5e7312b7a94b1573992b969a5b3ffe8a513150ef84aa72d804826e02b03018a3e61116663605ea14ec73970078c98ed596d3e8136bc8afe7a26c5a5029c4a50b5a90994bc40cc6dde728c99c1b602369fd375171b4f9b5a30323b8f8c';
const DB = env['APPWRITE_DATABASE_ID'];
const BASE_URL = env['APPWRITE_ENDPOINT']?.replace(/\/$/, '');
const VAULT_PATH = env['OBSIDIAN_VAULT_PATH'];

const HEADERS = {
    'Content-Type': 'application/json',
    'X-Appwrite-Project': PROJECT,
    'X-Appwrite-Key': KEY
};

function hash(text) {
    return crypto.createHash('sha256').update(text).digest('hex');
}

const delay = ms => new Promise(res => setTimeout(res, ms));

async function upsertBlock(block) {
    const blockId = hash(block.file_path + block.block_type + block.text).substring(0, 30);
    
    // Check if exists
    const checkUrl = `${BASE_URL}/databases/${DB}/collections/obsidian_blocks/documents?queries[]=${encodeURIComponent('{"method":"equal","values":["block_id","' + blockId + '"]}')}`;
    const checkRes = await fetch(checkUrl, { headers: HEADERS });
    
    if (checkRes.ok) {
        const data = await checkRes.json();
        if (data.total > 0) {
            // Already synced and same hash
            return;
        }
    }
    
    // Create new
    const payload = {
        documentId: 'unique()',
        data: {
            block_id: blockId,
            file_path: block.file_path,
            heading_path: block.heading_path,
            text: block.text.substring(0, 4999),
            block_type: block.block_type
        }
    };
    
    const res = await fetch(`${BASE_URL}/databases/${DB}/collections/obsidian_blocks/documents`, {
        method: 'POST',
        headers: HEADERS,
        body: JSON.stringify(payload)
    });
    
    if (!res.ok) {
        console.error("Failed to insert block:", await res.text());
    } else {
        console.log(`Synced block from ${block.file_path}`);
    }
    await delay(100);
}

function parseMarkdownToBlocks(filePath, relPath) {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n');
    
    let currentHeadings = [];
    let blocks = [];
    
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        
        // Track headings
        const headingMatch = line.match(/^(#+)\s+(.*)/);
        if (headingMatch) {
            const level = headingMatch[1].length;
            const text = headingMatch[2];
            currentHeadings = currentHeadings.slice(0, level - 1);
            currentHeadings[level - 1] = text;
            continue;
        }
        
        // Track list items and tasks
        const listMatch = line.match(/^[-*]\s+(.*)/);
        if (listMatch) {
            const isTask = line.match(/^[-*]\s+\[(.)\]\s+(.*)/);
            blocks.push({
                file_path: relPath,
                heading_path: currentHeadings.filter(Boolean),
                text: line,
                block_type: isTask ? 'task' : 'list_item'
            });
            continue;
        }
        
        // Track paragraphs (simplified)
        if (line.length > 50) {
             blocks.push({
                file_path: relPath,
                heading_path: currentHeadings.filter(Boolean),
                text: line,
                block_type: 'paragraph'
            });
        }
    }
    
    return blocks;
}

async function syncVault() {
    console.log(`Starting sync of vault: ${VAULT_PATH}`);
    
    async function scan(dir) {
        const items = fs.readdirSync(dir, { withFileTypes: true });
        for (const item of items) {
            if (item.isDirectory() && !item.name.startsWith('.')) {
                await scan(path.join(dir, item.name));
            } else if (item.isFile() && item.name.endsWith('.md')) {
                const fullPath = path.join(dir, item.name);
                const relPath = path.relative(VAULT_PATH, fullPath).replace(/\\/g, '/');
                console.log(`Parsing ${relPath}...`);
                
                try {
                    const blocks = parseMarkdownToBlocks(fullPath, relPath);
                    for (const b of blocks) {
                        await upsertBlock(b);
                    }
                } catch(e) {
                    console.error(`Error parsing ${relPath}: ${e.message}`);
                }
            }
        }
    }
    
    await scan(VAULT_PATH);
    console.log("\n✅ Vault Sync Complete!");
}

syncVault().catch(console.error);
