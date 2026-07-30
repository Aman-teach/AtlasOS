const fs = require('fs');

try {
    let code = fs.readFileSync('services/storage.ts', 'utf8');

    if (!code.includes("import { enqueueOperation } from './syncQueue';")) {
        code = code.replace("import { databases, DATABASE_ID, VOICE_NOTES_BUCKET_ID } from './appwrite';", "import { databases, DATABASE_ID, VOICE_NOTES_BUCKET_ID } from './appwrite';\nimport { enqueueOperation } from './syncQueue';");
        // Fallback if exactly that string isn't found
        if (!code.includes("enqueueOperation")) {
             code = code.replace("import { databases", "import { enqueueOperation } from './syncQueue';\nimport { databases");
        }
    }

    const regex = /await databases\.(create|update|delete)Document\(\s*DATABASE_ID,\s*'([^']+)',\s*([^,)]+)(?:,\s*([^,)]+))?.*?\s*\} catch \([^)]+\) \{(\s*console\.warn\([^;]+;\s*)/gs;

    let matches = 0;
    let newCode = code.replace(regex, (match, action, collection, id, payload, consoleWarn) => {
        matches++;
        let opAction = action.toUpperCase();
        let p = payload ? payload.trim() : 'undefined';
        if (p === 'getUserPerms()') p = 'undefined';
        
        let enqueueCall = `\n            await enqueueOperation({ action: '${opAction}', collectionId: '${collection}', documentId: ${id.trim()}${p !== 'undefined' ? `, payload: ${p}` : ''} });`;
        return match + enqueueCall;
    });

    console.log('Matches found and replaced:', matches);
    fs.writeFileSync('services/storage.ts', newCode);
    console.log('Successfully updated storage.ts');
} catch (e) {
    console.error('Error during refactoring:', e);
}
