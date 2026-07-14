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

async function getDocs(col) {
    const res = await fetch(`${BASE_URL}/databases/${DB}/collections/${col}/documents?limit=100`, { headers: HEADERS });
    if (res.ok) return (await res.json()).documents;
    return [];
}

async function deleteDoc(col, id) {
    await fetch(`${BASE_URL}/databases/${DB}/collections/${col}/documents/${id}`, {
        method: 'DELETE',
        headers: HEADERS
    });
}

async function createDoc(col, data) {
    const res = await fetch(`${BASE_URL}/databases/${DB}/collections/${col}/documents`, {
        method: 'POST',
        headers: HEADERS,
        body: JSON.stringify({
            documentId: 'unique()',
            data,
            permissions: ['read("any")', 'update("any")', 'delete("any")']
        })
    });
    if (!res.ok) {
        console.error(`Failed to create doc in ${col}:`, await res.text());
    } else {
        return await res.json();
    }
}

async function main() {
    console.log("Fetching existing data to clean...");
    const existingTasks = await getDocs('tasks');
    const existingSessions = await getDocs('focus_sessions');
    const existingHabits = await getDocs('habits');
    const existingLogs = await getDocs('habit_logs');
    const existingProjects = await getDocs('projects');
    const lifeAreas = await getDocs('life_areas');

    console.log("Cleaning old data...");
    for (const t of existingTasks) await deleteDoc('tasks', t.$id);
    for (const s of existingSessions) await deleteDoc('focus_sessions', s.$id);
    for (const h of existingHabits) await deleteDoc('habits', h.$id);
    for (const l of existingLogs) await deleteDoc('habit_logs', l.$id);
    for (const p of existingProjects) await deleteDoc('projects', p.$id);

    console.log("Finding Life Area IDs...");
    const areaMap = {};
    lifeAreas.forEach(la => {
        areaMap[la.name] = la.$id;
    });

    const craftId = areaMap['Craft'] || 'craft_area';
    const businessId = areaMap['Business'] || 'business_area';
    const healthId = areaMap['Health'] || 'health_area';
    const mindId = areaMap['Mind'] || 'mind_area';
    const learningId = areaMap['Learning'] || 'learning_area';

    console.log("Seeding Mock Projects...");
    const p1 = await createDoc('projects', {
        title: "Build Atlas Dashboard Redesign",
        description: "Completely revamp the dashboard statistics, charts, and metrics.",
        status: "active",
        lifeAreaId: craftId,
        dueDate: new Date(Date.now() + 5*24*60*60*1000).toISOString().split('T')[0]
    });

    const p2 = await createDoc('projects', {
        title: "Launch Sales Funnel Campaign",
        description: "Create ads, landing pages, and email copy.",
        status: "active",
        lifeAreaId: businessId,
        dueDate: new Date(Date.now() + 12*24*60*60*1000).toISOString().split('T')[0]
    });

    console.log("Seeding Mock Tasks...");
    const tData = [
        { title: "Refactor statistics page layout", priority: "high", status: "done", estimateMin: 60, completedAt: new Date(Date.now() - 1*24*60*60*1000).toISOString() },
        { title: "Design database schemas for Appwrite", priority: "high", status: "done", estimateMin: 45, completedAt: new Date(Date.now() - 3*24*60*60*1000).toISOString() },
        { title: "Draft copywriting for landing page", priority: "medium", status: "done", estimateMin: 90, completedAt: new Date(Date.now() - 2*24*60*60*1000).toISOString() },
        { title: "Implement Google Analytics tracking", priority: "medium", status: "todo", estimateMin: 30 },
        { title: "Cardio morning run 5km", priority: "low", status: "done", estimateMin: 30, completedAt: new Date(Date.now() - 4*24*60*60*1000).toISOString() },
        { title: "Read 10 pages of Atomic Habits", priority: "low", status: "done", estimateMin: 15, completedAt: new Date(Date.now() - 1*24*60*60*1000).toISOString() },
        { title: "Prepare weekly status presentation", priority: "medium", status: "todo", estimateMin: 60 },
        { title: "Plan sprint deliverables with team", priority: "high", status: "todo", estimateMin: 45 },
        { title: "Refactor styles using theme constants", priority: "low", status: "todo", estimateMin: 90 },
        { title: "Perform full audit of database permissions", priority: "high", status: "todo", estimateMin: 60 }
    ];

    const seededTasks = [];
    for (const td of tData) {
        const t = await createDoc('tasks', {
            title: td.title,
            priority: td.priority,
            status: td.status,
            estimateMin: td.estimateMin,
            accumulatedFocusMin: td.status === 'done' ? td.estimateMin : 0,
            completedAt: td.completedAt || null,
            leverageScore: td.priority === 'high' ? 80 : td.priority === 'medium' ? 50 : 20
        });
        if (t) seededTasks.push(t);
    }

    console.log("Seeding Mock Focus Sessions (last 14 days)...");
    const numDays = 14;
    for (let i = 0; i < numDays; i++) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dayStr = d.toISOString().split('T')[0];

        let sessionsCount = 2;
        if (i === 1 || i === 3 || i === 5 || i === 8 || i === 12) {
            sessionsCount = 4;
        } else if (i === 6 || i === 10) {
            sessionsCount = 0;
        }

        for (let s = 0; s < sessionsCount; s++) {
            const randomTask = seededTasks[Math.floor(Math.random() * seededTasks.length)];
            if (!randomTask) continue;

            const hour = 9 + s * 3;
            const sessionStart = new Date(d);
            sessionStart.setHours(hour, 0, 0, 0);

            const mins = i % 2 === 0 ? 60 : 90;
            const sessionEnd = new Date(sessionStart.getTime() + mins * 60 * 1000);

            await createDoc('focus_sessions', {
                taskId: randomTask.$id,
                startedAt: sessionStart.toISOString(),
                endedAt: sessionEnd.toISOString(),
                plannedMin: mins,
                actualMin: mins
            });
        }
    }

    console.log("Seeding Mock Habits & Logs...");
    const habitData = [
        { name: "Morning Breathing/Meditation", freq: "daily", area: mindId },
        { name: "Gym Workout / Run", freq: "daily", area: healthId },
        { name: "Write Clean Code 2h", freq: "daily", area: craftId }
    ];

    for (const hd of habitData) {
        const h = await createDoc('habits', {
            habitName: hd.name,
            frequency: hd.freq,
            lifeAreaId: hd.area,
            goal: "Complete daily session",
            reminderInterval: 1,
            difficultyLevel: "medium",
            isPublic: false
        });

        if (h) {
            for (let i = 0; i < 15; i++) {
                const logDate = new Date();
                logDate.setDate(logDate.getDate() - i);
                const logDateStr = logDate.toISOString().split('T')[0];

                let status = 'completed';
                if ((hd.name.includes("Gym") && (i === 3 || i === 7 || i === 11)) ||
                    (hd.name.includes("Code") && (i === 5 || i === 12)) ||
                    (hd.name.includes("Breathing") && (i === 9))) {
                    status = 'missed';
                }

                await createDoc('habit_logs', {
                    habitId: h.$id,
                    date: logDateStr,
                    completionStatus: status,
                    notes: status === 'missed' ? "Too busy today" : "Done early morning"
                });
            }
        }
    }

    console.log("🎉 Seeding completed successfully!");
}

main().catch(console.error);
