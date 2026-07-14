const fs = require('fs');
const transcript = fs.readFileSync('C:/Users/Aman Kumar/.gemini/antigravity/brain/8cd49a40-298d-426b-9ab7-16c1c4013cd8/.system_generated/logs/transcript.jsonl', 'utf8');
const lines = transcript.split('\n');
lines.forEach((l, idx) => {
    if (l.toLowerCase().includes('vidhi') || l.toLowerCase().includes('reel') || l.toLowerCase().includes('breathing')) {
        console.log(`Line ${idx}: ${l.substring(0, 500)}`);
    }
});
