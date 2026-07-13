const PROJECT = '6a4b75b7003d538d3d92';
const KEY = 'standard_9f3f64b1893c5620065e399b5b33410c64a60b1629b4f6fe93e48d5dbe2fc0975e09d4f5e7312b7a94b1573992b969a5b3ffe8a513150ef84aa72d804826e02b03018a3e61116663605ea14ec73970078c98ed596d3e8136bc8afe7a26c5a5029c4a50b5a90994bc40cc6dde728c99c1b602369fd375171b4f9b5a30323b8f8c';
const DB = 'atlas_os_db';
const BASE_URL = 'https://sgp.cloud.appwrite.io/v1';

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
    await delay(1000); // Give appwrite time to register the collection
}

async function createAttr(colId, type, key, required, size = null) {
    console.log(`  Adding attribute ${key}...`);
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
        await delay(500); // Rate limit buffer
    }
}

async function run() {
    try {
        // intelligence_artifacts
        await createCollection('intelligence_artifacts', 'Intelligence Artifacts');
        await createAttr('intelligence_artifacts', 'string', 'sourceType', true, 50);
        await createAttr('intelligence_artifacts', 'string', 'sourceId', true, 50);
        await createAttr('intelligence_artifacts', 'string', 'artifactType', true, 50);
        await createAttr('intelligence_artifacts', 'string', 'content', true, 5000);
        await createAttr('intelligence_artifacts', 'integer', 'importance', true);
        await createAttr('intelligence_artifacts', 'integer', 'urgency', true);
        await createAttr('intelligence_artifacts', 'integer', 'readiness', true);
        await createAttr('intelligence_artifacts', 'integer', 'confidence', true);
        await createAttr('intelligence_artifacts', 'string', 'supersededBy', false, 50);

        // graph_edges
        await createCollection('graph_edges', 'Graph Edges');
        await createAttr('graph_edges', 'string', 'fromType', true, 50);
        await createAttr('graph_edges', 'string', 'fromId', true, 50);
        await createAttr('graph_edges', 'string', 'toType', true, 50);
        await createAttr('graph_edges', 'string', 'toId', true, 50);
        await createAttr('graph_edges', 'string', 'relationshipType', true, 50);
        await createAttr('graph_edges', 'integer', 'confidence', true);
        await createAttr('graph_edges', 'string', 'status', true, 50);
        await createAttr('graph_edges', 'string', 'reason', false, 1000);
        await createAttr('graph_edges', 'string', 'createdBy', true, 50);

        // conversation_state
        await createCollection('conversation_state', 'Conversation State');
        await createAttr('conversation_state', 'string', 'threadId', true, 50);
        await createAttr('conversation_state', 'string', 'currentEntitiesJson', false, 5000);
        await createAttr('conversation_state', 'string', 'pendingIntent', false, 100);
        await createAttr('conversation_state', 'string', 'pendingAction', false, 100);

        // processing_jobs
        await createCollection('processing_jobs', 'Processing Jobs');
        await createAttr('processing_jobs', 'string', 'type', true, 50);
        await createAttr('processing_jobs', 'string', 'status', true, 50);
        await createAttr('processing_jobs', 'string', 'payloadJson', false, 5000);
        await createAttr('processing_jobs', 'string', 'resultJson', false, 5000);
        await createAttr('processing_jobs', 'string', 'error', false, 1000);
        await createAttr('processing_jobs', 'integer', 'retryCount', true);

        console.log('\n✅ Successfully built all schemas in Appwrite!');
    } catch (e) {
        console.error('Fatal error:', e);
    }
}

run();
