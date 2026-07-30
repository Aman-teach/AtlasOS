const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'context', 'AtlasContext.tsx');
let code = fs.readFileSync(filePath, 'utf8');

const targetStr = `      const totalFocusMin = recentFocus.reduce((sum, f) => sum + (f.actualMin || 0), 0);
      
      const prompt = \`Act as Atlas, an objective AI executive assistant. Give a 2-3 sentence \${timeOfDay} briefing.
Here is the user's current life context:
\${contextStr}
IMPORTANT TONE RULES:
- Be firm but warm. You are a trusted mentor, not a drill sergeant.
- Acknowledge what they HAVE done recently before pointing out gaps. If they completed tasks or did focus sessions, recognize that progress.
- Do not guilt-trip or catastrophize. No "zero action pushes everything into failure" type language.
- Be specific and actionable. Tell them what to focus on next based on their actual data.
- Keep it grounded and human. You genuinely care about their progress.

\${ATLAS_WRITING_SOUL}\`;`;

const replacementStr = `      const totalFocusMin = recentFocus.reduce((sum, f) => sum + (f.actualMin || 0), 0);
      
      // Recent habit completions
      const recentDone = habitLogs.filter(l => l.date >= yesterdayIso && l.completionStatus === 'done');
      const doneStr = recentDone.map(l => {
          const h = habits.find(hab => hab.id === l.habitId);
          return h?.habitName;
      }).filter(Boolean).join(', ');

      let contextStr = \`Life Areas: \${JSON.stringify(lifeAreas.map(la => ({ name: la.name, state: la.state })))}\\n\`;
      contextStr += \`Goals: \${activeGoals || 'None'}\\n\`;
      contextStr += \`Projects: \${activeProjects || 'None'}\\n\`;
      contextStr += \`Active Tasks: \${activeTasks.length} pending.\\n\`;
      contextStr += \`Recent Activity (last 3 days): Completed \${recentCompleted.length} tasks (\${recentCompletedStr}), \${recentFocus.length} focus sessions (\${totalFocusMin} total min).\\n\`;
      if (doneStr) contextStr += \`Recent Habits Completed: \${doneStr}\\n\`;
      if (missedStr) contextStr += \`Recent Habit Failures/Relapses: \${missedStr}\\n\`;
      if (dailyDirective) contextStr += \`Daily Directive: \${dailyDirective.directive}\\n\`;
      
      const hour = new Date().getHours();
      const timeOfDay = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
      
      const prompt = \`Act as Atlas, an elite AI executive mentor. Give a 2-3 sentence \${timeOfDay} briefing.
Here is the user's current life context:
\${contextStr}
IMPORTANT TONE RULES:
- Be firm but warm. You are a trusted mentor.
- If Active Tasks > 0, NEVER say they have no active tasks or projects. Acknowledge their pending tasks and tell them exactly which one to start on.
- If they have 0 recent completed tasks but have pending tasks, gently point out the stagnation and urge them to knock out just one task to build momentum.
- Do not repeat the exact same phrase every time. Be dynamic, conversational, and direct.
- Keep it grounded and human.

\${ATLAS_WRITING_SOUL}\`;`;

if (code.includes(targetStr)) {
    code = code.replace(targetStr, replacementStr);
    fs.writeFileSync(filePath, code);
    console.log('Patched');
} else {
    console.log('Target string not found');
}
