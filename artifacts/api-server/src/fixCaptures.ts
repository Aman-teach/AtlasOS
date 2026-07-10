import { Client, Databases, Permission, Role } from 'node-appwrite';

const endpoint = process.env.EXPO_PUBLIC_APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1';
const projectId = '6a4b75b7003d538d3d92';
const apiKey = 'standard_9f3f64b1893c5620065e399b5b33410c64a60b1629b4f6fe93e48d5dbe2fc0975e09d4f5e7312b7a94b1573992b969a5b3ffe8a513150ef84aa72d804826e02b03018a3e61116663605ea14ec73970078c98ed596d3e8136bc8afe7a26c5a5029c4a50b5a90994bc40cc6dde728c99c1b602369fd375171b4f9b5a30323b8f8c';

const client = new Client()
    .setEndpoint(endpoint)
    .setProject(projectId)
    .setKey(apiKey);

const databases = new Databases(client);

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function fixCaptures() {
    const dbId = 'atlas_os_db';
    const capturesId = 'captures';
    
    try {
        await databases.deleteCollection(dbId, capturesId);
        console.log('Deleted old captures collection');
        await wait(2000);
    } catch(e) {
        // ignore if not exists
    }

    try {
        const userPerms = [
            Permission.read(Role.users()),
            Permission.create(Role.users()),
            Permission.update(Role.users()),
            Permission.delete(Role.users()),
        ];
        
        await databases.createCollection(dbId, capturesId, 'Captures', userPerms);
        console.log(`✅ Created Collection: Captures`);
        
        // Use 1,000,000 for large text fields to force Appwrite to use LONGTEXT (which bypasses row size limits)
        await databases.createStringAttribute(dbId, capturesId, 'rawText', 1000000, false);
        await databases.createStringAttribute(dbId, capturesId, 'transcript', 1000000, false);
        await databases.createStringAttribute(dbId, capturesId, 'type', 50, true);
        await databases.createStringAttribute(dbId, capturesId, 'status', 50, true);
        await databases.createStringAttribute(dbId, capturesId, 'summary', 1000000, false);
        await databases.createStringAttribute(dbId, capturesId, 'extractedTasksJson', 1000000, false);
        await databases.createStringAttribute(dbId, capturesId, 'extractedMemoriesJson', 1000000, false);
        console.log(`✅ Configured attributes for Captures successfully`);
        
    } catch(e: any) {
        console.error('Error creating Captures:', e.message);
    }
}

fixCaptures();
