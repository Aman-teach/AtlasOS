const fs = require('fs');

// 1. Export isLocalUser in storage.ts
let storageCode = fs.readFileSync('services/storage.ts', 'utf8');
storageCode = storageCode.replace('const isLocalUser = () =>', 'export const isLocalUser = () =>');

// 2. Ensure enqueueOperation is imported in storage.ts
if (!storageCode.includes("import { enqueueOperation } from './syncQueue';")) {
    storageCode = "import { enqueueOperation } from './syncQueue';\n" + storageCode;
}

// 3. Fix payload for addFocusSession
storageCode = storageCode.replace(/payload: \{ taskId: s\.taskId, startTime: s\.startTime, duration: s\.duration, status: s\.status, actualMin: s\.actualMin \} /g, "payload: s ");

fs.writeFileSync('services/storage.ts', storageCode);

// 4. Fix AtlasContext.tsx Provider value
let contextCode = fs.readFileSync('context/AtlasContext.tsx', 'utf8');
if (!contextCode.includes("isSyncing,")) {
    // Try to find the exact provider line if the first replace failed
    contextCode = contextCode.replace(/<AtlasContext\.Provider value=\{\{/, "<AtlasContext.Provider value={{\n      isSyncing,");
}
// Double check if we still have the error: "Property 'isSyncing' is missing"
if (!contextCode.match(/value=\{\{[\s\S]*isSyncing/)) {
     contextCode = contextCode.replace("tasks, projects, goals,", "isSyncing, tasks, projects, goals,");
}

fs.writeFileSync('context/AtlasContext.tsx', contextCode);

console.log("Fixes applied.");
