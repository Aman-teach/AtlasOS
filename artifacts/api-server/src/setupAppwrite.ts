import { Client, Databases, Storage, Permission, Role } from 'node-appwrite';

const endpoint = process.env.EXPO_PUBLIC_APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1';
const projectId = '6a4b75b7003d538d3d92';
const apiKey = 'standard_9f3f64b1893c5620065e399b5b33410c64a60b1629b4f6fe93e48d5dbe2fc0975e09d4f5e7312b7a94b1573992b969a5b3ffe8a513150ef84aa72d804826e02b03018a3e61116663605ea14ec73970078c98ed596d3e8136bc8afe7a26c5a5029c4a50b5a90994bc40cc6dde728c99c1b602369fd375171b4f9b5a30323b8f8c';

const client = new Client()
    .setEndpoint(endpoint)
    .setProject(projectId)
    .setKey(apiKey);

const databases = new Databases(client);
const storage = new Storage(client);

// Create wait utility for Appwrite async schema creation
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function main() {
    try {
        console.log('--- Starting AtlasOS Appwrite Setup ---');
        
        // 1. Create Database
        const dbId = 'atlas_os_db';
        try {
            await databases.create(dbId, 'AtlasOS');
            console.log(`✅ Created Database: AtlasOS (${dbId})`);
        } catch (e: any) {
            if (e.code === 409) console.log(`✅ Database AtlasOS already exists.`);
            else throw e;
        }

        // Permissions for collections (only logged-in users can read/write their own docs)
        const userPerms = [
            Permission.read(Role.users()),
            Permission.create(Role.users()),
            Permission.update(Role.users()),
            Permission.delete(Role.users()),
        ];

        // 2. Tasks Collection
        const tasksId = 'tasks';
        try {
            await databases.createCollection(dbId, tasksId, 'Tasks', userPerms);
            console.log(`✅ Created Collection: Tasks`);
            
            await databases.createStringAttribute(dbId, tasksId, 'title', 255, true);
            await databases.createStringAttribute(dbId, tasksId, 'notes', 5000, false);
            await databases.createStringAttribute(dbId, tasksId, 'status', 50, true);
            await databases.createStringAttribute(dbId, tasksId, 'priority', 50, true);
            await databases.createIntegerAttribute(dbId, tasksId, 'leverageScore', true);
            await databases.createIntegerAttribute(dbId, tasksId, 'estimateMin', false);
            await databases.createIntegerAttribute(dbId, tasksId, 'defaultFocusMin', false);
            await databases.createIntegerAttribute(dbId, tasksId, 'accumulatedFocusMin', false);
            await databases.createStringAttribute(dbId, tasksId, 'dueDate', 100, false);
            await databases.createStringAttribute(dbId, tasksId, 'scheduledFor', 100, false);
            await databases.createStringAttribute(dbId, tasksId, 'sourceCaptureId', 100, false);
            await databases.createStringAttribute(dbId, tasksId, 'completedAt', 100, false);
            await databases.createStringAttribute(dbId, tasksId, 'recurrenceRule', 50, false);
            await databases.createStringAttribute(dbId, tasksId, 'reminderTime', 100, false);
            await databases.createStringAttribute(dbId, tasksId, 'tagIds', 100, false, undefined, true); // array
            
            console.log(`✅ Configured attributes for Tasks (Wait a few seconds for attributes to be active)`);
            await wait(2000);
        } catch (e: any) {
            if (e.code === 409) console.log(`✅ Tasks Collection already exists.`);
            else console.error('Error creating Tasks:', e.message);
        }

        // 3. Tags Collection
        const tagsId = 'tags';
        try {
            await databases.createCollection(dbId, tagsId, 'Tags', userPerms);
            console.log(`✅ Created Collection: Tags`);
            
            await databases.createStringAttribute(dbId, tagsId, 'name', 100, true);
            await databases.createStringAttribute(dbId, tagsId, 'color', 50, true);
            console.log(`✅ Configured attributes for Tags`);
            await wait(2000);
        } catch (e: any) {
            if (e.code === 409) console.log(`✅ Tags Collection already exists.`);
            else console.error('Error creating Tags:', e.message);
        }

        // 4. Captures Collection
        const capturesId = 'captures';
        try {
            await databases.createCollection(dbId, capturesId, 'Captures', userPerms);
            console.log(`✅ Created Collection: Captures`);
            
            await databases.createStringAttribute(dbId, capturesId, 'rawText', 5000, false);
            await databases.createStringAttribute(dbId, capturesId, 'transcript', 5000, false);
            await databases.createStringAttribute(dbId, capturesId, 'type', 50, true);
            await databases.createStringAttribute(dbId, capturesId, 'status', 50, true);
            await databases.createStringAttribute(dbId, capturesId, 'summary', 5000, false);
            // Extracted items will be stored as JSON strings to bypass array limits
            await databases.createStringAttribute(dbId, capturesId, 'extractedTasksJson', 10000, false);
            await databases.createStringAttribute(dbId, capturesId, 'extractedMemoriesJson', 10000, false);
            console.log(`✅ Configured attributes for Captures`);
            await wait(2000);
        } catch (e: any) {
            if (e.code === 409) console.log(`✅ Captures Collection already exists.`);
            else console.error('Error creating Captures:', e.message);
        }

        // 5. Memories Collection
        const memoriesId = 'memories';
        try {
            await databases.createCollection(dbId, memoriesId, 'Memories', userPerms);
            console.log(`✅ Created Collection: Memories`);
            
            await databases.createStringAttribute(dbId, memoriesId, 'type', 50, true);
            await databases.createStringAttribute(dbId, memoriesId, 'content', 5000, true);
            await databases.createStringAttribute(dbId, memoriesId, 'mode', 50, true);
            await databases.createIntegerAttribute(dbId, memoriesId, 'importance', true);
            await databases.createStringAttribute(dbId, memoriesId, 'sourceCaptureId', 100, false);
            await databases.createStringAttribute(dbId, memoriesId, 'tags', 100, false, undefined, true); // array
            console.log(`✅ Configured attributes for Memories`);
            await wait(2000);
        } catch (e: any) {
            if (e.code === 409) console.log(`✅ Memories Collection already exists.`);
            else console.error('Error creating Memories:', e.message);
        }


        // 6. Life Areas Collection
        const lifeAreasId = 'life_areas';
        try {
            await databases.createCollection(dbId, lifeAreasId, 'Life Areas', userPerms);
            console.log(`✅ Created Collection: Life Areas`);
            await databases.createStringAttribute(dbId, lifeAreasId, 'name', 50, true);
            await databases.createStringAttribute(dbId, lifeAreasId, 'state', 50, true);
            await databases.createIntegerAttribute(dbId, lifeAreasId, 'momentum', true);
            await databases.createIntegerAttribute(dbId, lifeAreasId, 'level', false);
            await databases.createIntegerAttribute(dbId, lifeAreasId, 'xp', false);
            await databases.createIntegerAttribute(dbId, lifeAreasId, 'goalCount', true);
            await databases.createIntegerAttribute(dbId, lifeAreasId, 'tasksDoneToday', true);
            console.log(`✅ Configured attributes for Life Areas`);
            await wait(2000);
        } catch (e: any) {
            if (e.code === 409) console.log(`✅ Life Areas Collection already exists.`);
            else console.error('Error creating Life Areas:', e.message);
        }

        // 7. Goals Collection
        const goalsId = 'goals';
        try {
            await databases.createCollection(dbId, goalsId, 'Goals', userPerms);
            console.log(`✅ Created Collection: Goals`);
            await databases.createStringAttribute(dbId, goalsId, 'lifeAreaId', 100, true);
            await databases.createStringAttribute(dbId, goalsId, 'title', 255, true);
            await databases.createStringAttribute(dbId, goalsId, 'type', 50, false);
            await databases.createFloatAttribute(dbId, goalsId, 'numericCurrent', false);
            await databases.createFloatAttribute(dbId, goalsId, 'numericTarget', false);
            await databases.createStringAttribute(dbId, goalsId, 'numericUnit', 100, false);
            await databases.createIntegerAttribute(dbId, goalsId, 'progress', false);
            await databases.createStringAttribute(dbId, goalsId, 'milestonesJson', 10000, false);
            await databases.createStringAttribute(dbId, goalsId, 'why', 5000, false);
            await databases.createStringAttribute(dbId, goalsId, 'targetDate', 100, false);
            await databases.createStringAttribute(dbId, goalsId, 'status', 50, true);
            await databases.createStringAttribute(dbId, goalsId, 'completedAt', 100, false);
            console.log(`✅ Configured attributes for Goals`);
            await wait(2000);
        } catch (e: any) {
            if (e.code === 409) console.log(`✅ Goals Collection already exists.`);
            else console.error('Error creating Goals:', e.message);
        }

        // 8. Projects Collection
        const projectsId = 'projects';
        try {
            await databases.createCollection(dbId, projectsId, 'Projects', userPerms);
            console.log(`✅ Created Collection: Projects`);
            await databases.createStringAttribute(dbId, projectsId, 'goalId', 100, false);
            await databases.createStringAttribute(dbId, projectsId, 'lifeAreaId', 100, false);
            await databases.createStringAttribute(dbId, projectsId, 'title', 255, true);
            await databases.createStringAttribute(dbId, projectsId, 'description', 5000, false);
            await databases.createStringAttribute(dbId, projectsId, 'dueDate', 100, false);
            await databases.createStringAttribute(dbId, projectsId, 'reminderTime', 100, false);
            await databases.createStringAttribute(dbId, projectsId, 'status', 50, true);
            await databases.createStringAttribute(dbId, projectsId, 'completedAt', 100, false);
            console.log(`✅ Configured attributes for Projects`);
            await wait(2000);
        } catch (e: any) {
            if (e.code === 409) console.log(`✅ Projects Collection already exists.`);
            else console.error('Error creating Projects:', e.message);
        }

        // 9. Focus Sessions Collection
        const focusSessionsId = 'focus_sessions';
        try {
            await databases.createCollection(dbId, focusSessionsId, 'Focus Sessions', userPerms);
            console.log(`✅ Created Collection: Focus Sessions`);
            await databases.createStringAttribute(dbId, focusSessionsId, 'taskId', 100, true);
            await databases.createStringAttribute(dbId, focusSessionsId, 'startedAt', 100, true);
            await databases.createStringAttribute(dbId, focusSessionsId, 'endedAt', 100, false);
            await databases.createIntegerAttribute(dbId, focusSessionsId, 'plannedMin', true);
            await databases.createIntegerAttribute(dbId, focusSessionsId, 'actualMin', false);
            console.log(`✅ Configured attributes for Focus Sessions`);
            await wait(2000);
        } catch (e: any) {
            if (e.code === 409) console.log(`✅ Focus Sessions Collection already exists.`);
            else console.error('Error creating Focus Sessions:', e.message);
        }
        // 10. Voice Notes Storage Bucket
        const bucketId = 'voice_notes';
        try {
            await storage.createBucket(bucketId, 'Voice Notes', userPerms, false, false, undefined, ['mp3', 'm4a', 'wav']);
            console.log(`✅ Created Storage Bucket: Voice Notes`);
        } catch (e: any) {
            if (e.code === 409) console.log(`✅ Bucket Voice Notes already exists.`);
            else console.error('Error creating bucket:', e.message);
        }

        console.log('--- Setup Complete! ---');
    } catch (error) {
        console.error('Migration failed:', error);
    }
}

main();

