const fs = require('fs');
const path = require('path');

const storagePath = path.join(__dirname, 'services', 'storage.ts');
let storageCode = fs.readFileSync(storagePath, 'utf8');

const updateLogic = `
export const updateLifeArea = async (id: string, updates: Partial<LifeArea>): Promise<void> => {
  const payload = compact(updates);
  if (!isLocalUser()) {
    try {
      await databases.updateDocument(DATABASE_ID, 'life_areas', id, payload);
    } catch (e) {
      console.warn('Life Area update saved locally, will sync to cloud when online:', e);
      await enqueueOperation({ action: 'UPDATE', collectionId: 'life_areas', documentId: id, payload });
    }
  }
  
  const areas = await getLocal<LifeArea[]>('lifeAreas', []);
  const next = areas.map(a => a.id === id ? { ...a, ...updates } : a);
  await setLocal('lifeAreas', next);
};
`;

if (!storageCode.includes('export const updateLifeArea')) {
    storageCode = storageCode.replace('export const deleteLifeArea', updateLogic + '\nexport const deleteLifeArea');
    fs.writeFileSync(storagePath, storageCode);
    console.log("Added updateLifeArea to storage.ts");
}

const contextPath = path.join(__dirname, 'context', 'AtlasContext.tsx');
let contextCode = fs.readFileSync(contextPath, 'utf8');

// Patch completeTask
const completeTaskRegex = /return \{ \.\.\.la, tasksDoneToday: la\.tasksDoneToday \+ 1, xp: newXp, level: newLevel \};\n\s*\}\n\s*return la;\n\s*\}\);\n\s*storage\.saveLifeAreas\(next\);/g;
if (completeTaskRegex.test(contextCode)) {
    contextCode = contextCode.replace(completeTaskRegex, `storage.updateLifeArea(la.id, { tasksDoneToday: la.tasksDoneToday + 1, xp: newXp, level: newLevel });\n              return { ...la, tasksDoneToday: la.tasksDoneToday + 1, xp: newXp, level: newLevel };\n           }\n           return la;\n        });`);
    console.log("Patched completeTask in AtlasContext.tsx");
}

// Patch awardXp
const awardXpRegex = /return \{ \.\.\.a, xp: newXp, level: newLevel \};\n\s*\}\n\s*return a;\n\s*\}\);\n\s*storage\.saveLifeAreas\(next\);/g;
if (awardXpRegex.test(contextCode)) {
    contextCode = contextCode.replace(awardXpRegex, `storage.updateLifeArea(lifeAreaId, { xp: newXp, level: newLevel });\n          return { ...a, xp: newXp, level: newLevel };\n        }\n        return a;\n      });`);
    console.log("Patched awardXp in AtlasContext.tsx");
}

fs.writeFileSync(contextPath, contextCode);
console.log("Done.");
