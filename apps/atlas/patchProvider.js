const fs = require('fs');
const path = require('path');

const contextPath = path.join(__dirname, 'context', 'AtlasContext.tsx');
let code = fs.readFileSync(contextPath, 'utf8');

// Inject getDirectiveByDate into the Provider value
if (!code.includes('getDirectiveByDate: storage.getDailyDirective')) {
    code = code.replace(
        /dailyFocusGoal, updateDailyFocusGoal\n\s*\}\}>/g,
        `dailyFocusGoal, updateDailyFocusGoal,\n      getDirectiveByDate: storage.getDailyDirective\n    }}>`
    );
    fs.writeFileSync(contextPath, code);
    console.log("Patched AtlasContext.tsx");
} else {
    console.log("Already patched.");
}
