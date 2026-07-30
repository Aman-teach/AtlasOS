const fs = require('fs');

const targetWarns = [
    {
        warn: "console.warn('Task saved locally, will sync to cloud when online:', e);",
        replacement: "console.warn('Task saved locally, will sync to cloud when online:', e);\n            await enqueueOperation({ action: 'CREATE', collectionId: 'tasks', documentId: localId, payload });"
    },
    {
        warn: "console.warn('Task update saved locally, will sync to cloud when online:', e);",
        replacement: "console.warn('Task update saved locally, will sync to cloud when online:', e);\n            await enqueueOperation({ action: 'UPDATE', collectionId: 'tasks', documentId: id, payload });"
    },
    {
        warn: "console.warn('Failed to delete task from cloud:', e);",
        replacement: "console.warn('Failed to delete task from cloud:', e);\n            await enqueueOperation({ action: 'DELETE', collectionId: 'tasks', documentId: id });"
    },
    {
        warn: "console.warn('Habit saved locally, will sync to cloud when online:', e);",
        replacement: "console.warn('Habit saved locally, will sync to cloud when online:', e);\n            await enqueueOperation({ action: 'CREATE', collectionId: 'habits', documentId: localId, payload });"
    },
    {
        warn: "console.warn('Habit update saved locally, will sync to cloud when online:', e);",
        replacement: "console.warn('Habit update saved locally, will sync to cloud when online:', e);\n            await enqueueOperation({ action: 'UPDATE', collectionId: 'habits', documentId: id, payload });"
    },
    {
        warn: "console.warn('Failed to delete habit from cloud:', e);",
        replacement: "console.warn('Failed to delete habit from cloud:', e);\n            await enqueueOperation({ action: 'DELETE', collectionId: 'habits', documentId: id });"
    },
    {
        warn: "console.warn('Habit log saved locally, will sync to cloud when online:', e);",
        replacement: "console.warn('Habit log saved locally, will sync to cloud when online:', e);\n            await enqueueOperation({ action: 'CREATE', collectionId: 'habit_logs', documentId: localId, payload });"
    },
    {
        warn: "console.warn('Failed to delete habit log from cloud:', e);",
        replacement: "console.warn('Failed to delete habit log from cloud:', e);\n            await enqueueOperation({ action: 'DELETE', collectionId: 'habit_logs', documentId: id });"
    },
    {
        warn: "console.warn('Failed to add cloud focus session, using local fallback:', e);",
        replacement: "console.warn('Failed to add cloud focus session, using local fallback:', e);\n      await enqueueOperation({ action: 'CREATE', collectionId: 'focus_sessions', documentId: session.id, payload: { taskId: s.taskId, startTime: s.startTime, duration: s.duration, status: s.status, actualMin: s.actualMin } });"
    },
    {
        warn: "console.warn('Failed to update cloud focus session, using local fallback:', e);",
        replacement: "console.warn('Failed to update cloud focus session, using local fallback:', e);\n      const { id: _id, ...payload } = updates;\n      await enqueueOperation({ action: 'UPDATE', collectionId: 'focus_sessions', documentId: id, payload });"
    },
    {
        warn: "console.warn('Failed to delete cloud focus session, using local fallback:', e);",
        replacement: "console.warn('Failed to delete cloud focus session, using local fallback:', e);\n      await enqueueOperation({ action: 'DELETE', collectionId: 'focus_sessions', documentId: id });"
    }
];

let code = fs.readFileSync('services/storage.ts', 'utf8');

if (!code.includes("import { enqueueOperation }")) {
    code = code.replace("import { databases, DATABASE_ID, VOICE_NOTES_BUCKET_ID } from './appwrite';", "import { databases, DATABASE_ID, VOICE_NOTES_BUCKET_ID } from './appwrite';\nimport { enqueueOperation } from './syncQueue';");
}

let count = 0;
for (const tw of targetWarns) {
    if (code.includes(tw.warn)) {
        code = code.replace(tw.warn, tw.replacement);
        count++;
    }
}

fs.writeFileSync('services/storage.ts', code);
console.log(`Replaced ${count} core offline functions`);
