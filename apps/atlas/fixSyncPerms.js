const fs = require('fs');
const path = require('path');

// 1. Export getUserPerms in storage.ts
const storagePath = path.join(__dirname, 'services', 'storage.ts');
let storageCode = fs.readFileSync(storagePath, 'utf8');
if (!storageCode.includes('export const getUserPerms')) {
    storageCode = storageCode.replace('const getUserPerms = () =>', 'export const getUserPerms = () =>');
    fs.writeFileSync(storagePath, storageCode);
    console.log("Exported getUserPerms");
}

// 2. Update syncQueue.ts
const syncQueuePath = path.join(__dirname, 'services', 'syncQueue.ts');
let syncCode = fs.readFileSync(syncQueuePath, 'utf8');

if (!syncCode.includes('getUserPerms')) {
    syncCode = syncCode.replace("import { isLocalUser } from './storage';", "import { isLocalUser, getUserPerms } from './storage';");
    syncCode = syncCode.replace("await databases.createDocument(DATABASE_ID, op.collectionId, op.documentId, op.payload);", "await databases.createDocument(DATABASE_ID, op.collectionId, op.documentId, op.payload, getUserPerms());");
    fs.writeFileSync(syncQueuePath, syncCode);
    console.log("Updated syncQueue.ts with getUserPerms");
}

console.log("Tests/fixes complete.");
