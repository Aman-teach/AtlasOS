const PROJECT = '6a4b75b7003d538d3d92';
const KEY = 'standard_9f3f64b1893c5620065e399b5b33410c64a60b1629b4f6fe93e48d5dbe2fc0975e09d4f5e7312b7a94b1573992b969a5b3ffe8a513150ef84aa72d804826e02b03018a3e61116663605ea14ec73970078c98ed596d3e8136bc8afe7a26c5a5029c4a50b5a90994bc40cc6dde728c99c1b602369fd375171b4f9b5a30323b8f8c';
const DB = 'atlas_os_db';
const BASE_URL = 'https://sgp.cloud.appwrite.io/v1';

const HEADERS = {
    'Content-Type': 'application/json',
    'X-Appwrite-Project': PROJECT,
    'X-Appwrite-Key': KEY
};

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

async function main() {
    console.log("Removing demo data...");

    // Demo project titles
    const demoProjectTitles = ["Build Atlas Dashboard Redesign", "Launch Sales Funnel Campaign"];
    const projects = await getDocs('projects');
    const demoProjectIds = [];
    for (const p of projects) {
        if (demoProjectTitles.includes(p.title)) {
            console.log(`Deleting project: ${p.title}`);
            await deleteDoc('projects', p.$id);
            demoProjectIds.push(p.$id);
        }
    }

    // Demo task titles
    const demoTaskTitles = [
        "Refactor statistics page layout",
        "Design database schemas for Appwrite",
        "Draft copywriting for landing page",
        "Implement Google Analytics tracking",
        "Cardio morning run 5km",
        "Read 10 pages of Atomic Habits",
        "Prepare weekly status presentation",
        "Plan sprint deliverables with team",
        "Refactor styles using theme constants",
        "Perform full audit of database permissions"
    ];
    const tasks = await getDocs('tasks');
    const demoTaskIds = [];
    for (const t of tasks) {
        if (demoTaskTitles.includes(t.title)) {
            console.log(`Deleting task: ${t.title}`);
            await deleteDoc('tasks', t.$id);
            demoTaskIds.push(t.$id);
        }
    }

    // Demo focus sessions (any focus session pointing to a demo task)
    const sessions = await getDocs('focus_sessions');
    for (const s of sessions) {
        if (demoTaskIds.includes(s.taskId)) {
            console.log(`Deleting focus session for task ID: ${s.taskId}`);
            await deleteDoc('focus_sessions', s.$id);
        }
    }

    // Demo habits
    const demoHabitNames = [
        "Morning Breathing/Meditation",
        "Gym Workout / Run",
        "Write Clean Code 2h"
    ];
    const habits = await getDocs('habits');
    const demoHabitIds = [];
    for (const h of habits) {
        if (demoHabitNames.includes(h.habitName)) {
            console.log(`Deleting habit: ${h.habitName}`);
            await deleteDoc('habits', h.$id);
            demoHabitIds.push(h.$id);
        }
    }

    // Demo habit logs (any log pointing to a demo habit)
    const logs = await getDocs('habit_logs');
    for (const l of logs) {
        if (demoHabitIds.includes(l.habitId)) {
            console.log(`Deleting log for habit ID: ${l.habitId}`);
            await deleteDoc('habit_logs', l.$id);
        }
    }

    console.log("Cleanup completed!");
}

main().catch(console.error);
