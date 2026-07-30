const fs = require('fs');
const path = require('path');

console.log("Patching types/atlas.ts...");
const typesPath = path.join(__dirname, 'types', 'atlas.ts');
let typesCode = fs.readFileSync(typesPath, 'utf8');
if (!typesCode.includes('recentJournals')) {
    typesCode = typesCode.replace(
        /lastUpdated: string;\n\s*\}/g,
        "lastUpdated: string;\n  recentJournals?: any[];\n  recentFocusSessions?: any[];\n}"
    );
    fs.writeFileSync(typesPath, typesCode);
}

console.log("Patching services/storage.ts...");
const storagePath = path.join(__dirname, 'services', 'storage.ts');
let storageCode = fs.readFileSync(storagePath, 'utf8');
if (!storageCode.includes('const allReviews')) {
    storageCode = storageCode.replace(
        /const artifacts = await getIntelligenceArtifacts\(\);/,
        `const artifacts = await getIntelligenceArtifacts();
  const allReviews = await getReviews();
  const allFocus = await getFocusSessions();
  
  const threeDaysAgoObj = new Date();
  threeDaysAgoObj.setDate(threeDaysAgoObj.getDate() - 3);
  const threeDaysIsoStr = threeDaysAgoObj.toISOString().split('T')[0];
  
  const recentJournals = allReviews.filter(r => r.date >= threeDaysIsoStr).slice(0, 5);
  const recentFocusSessions = allFocus.filter(f => {
     const d = f.endedAt || f.startedAt || '';
     return d >= threeDaysIsoStr;
  });`
    );
    storageCode = storageCode.replace(
        /currentBlockers,\n\s*lastUpdated: new Date\(\)\.toISOString\(\)\n\s*\};/g,
        "currentBlockers,\n    recentJournals,\n    recentFocusSessions,\n    lastUpdated: new Date().toISOString()\n  };"
    );
    fs.writeFileSync(storagePath, storageCode);
}

console.log("Patching context/AtlasContext.tsx...");
const contextPath = path.join(__dirname, 'context', 'AtlasContext.tsx');
let contextCode = fs.readFileSync(contextPath, 'utf8');

if (contextCode.includes('f => f.endedAt && f.endedAt >=')) {
    contextCode = contextCode.replace(
        /const recentFocus = focusSessions\.filter\(f => f\.endedAt && f\.endedAt >= threeDaysIso\);/g,
        `const recentFocus = focusSessions.filter(f => {
        const d = f.endedAt || f.startedAt || '';
        return d >= threeDaysIso;
      });`
    );
}

if (contextCode.includes('const newDirective = {') && !contextCode.includes('goodMorning: data.goodMorning')) {
    contextCode = contextCode.replace(
        /const newDirective = \{\n\s*date: todayStr,\n\s*directive: data\.directive,\n\s*patterns: data\.patterns \|\| \[\],\n\s*read: false\n\s*\};/g,
        `const newDirective = {
                 date: todayStr,
                 directive: data.directive,
                 patterns: data.patterns || [],
                 goodMorning: data.goodMorning,
                 weekAhead: data.weekAhead,
                 topThingsToDo: data.topThingsToDo,
                 bigRocksAndRisks: data.bigRocksAndRisks,
                 relationshipsAndEnergy: data.relationshipsAndEnergy,
                 memorableMoments: data.memorableMoments,
                 read: false
              };`
    );
}
fs.writeFileSync(contextPath, contextCode);

console.log("Patching api-server/src/routes/atlas.ts...");
const apiPath = path.join(__dirname, '..', 'api-server', 'src', 'routes', 'atlas.ts');
if (fs.existsSync(apiPath)) {
    let apiCode = fs.readFileSync(apiPath, 'utf8');
    const oldPromptRegex = /const DEEP_INSIGHTS_SYSTEM = `You are Atlas's pattern recognition engine[\s\S]*?\n\}`;/m;
    
    const newPrompt = `const DEEP_INSIGHTS_SYSTEM = \`You are Atlas's elite executive mentor and pattern recognition engine.
The user has provided their recent life data (tasks, focus sessions, captures, and raw journal entries/voice transcripts).
Do NOT just summarize. Act as a trusted mentor who genuinely cares about their progress. Identify hidden psychological, behavioral, or productivity patterns. Cross-reference their life areas. Understand their context deeply from their journals.

Return valid JSON only (no markdown). Structure:
{
  "patterns": ["Observation 1", "Observation 2"],
  "directive": "One highly strategic, actionable directive for TODAY.",
  "goodMorning": "A personalized, empathetic morning briefing acknowledging their recent thoughts or progress.",
  "weekAhead": ["Strategic point 1", "Strategic point 2"],
  "topThingsToDo": ["High leverage task 1", "High leverage task 2", "High leverage task 3"],
  "bigRocksAndRisks": ["Potential risk or blocker to watch out for"],
  "relationshipsAndEnergy": ["Insights into their momentum, energy, or relationships"],
  "memorableMoments": ["A reflection on a recent win or profound thought they had"]
}\`;`;

    if (apiCode.match(oldPromptRegex)) {
        apiCode = apiCode.replace(oldPromptRegex, newPrompt);
        fs.writeFileSync(apiPath, apiCode);
        console.log("Patched api-server successfully!");
    } else {
        console.log("Could not match old prompt in api-server.");
    }
} else {
    console.log("api-server path not found: " + apiPath);
}

console.log("Done.");
