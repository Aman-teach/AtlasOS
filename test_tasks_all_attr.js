const PROJECT = '6a4b75b7003d538d3d92';
const KEY = 'standard_9f3f64b1893c5620065e399b5b33410c64a60b1629b4f6fe93e48d5dbe2fc0975e09d4f5e7312b7a94b1573992b969a5b3ffe8a513150ef84aa72d804826e02b03018a3e61116663605ea14ec73970078c98ed596d3e8136bc8afe7a26c5a5029c4a50b5a90994bc40cc6dde728c99c1b602369fd375171b4f9b5a30323b8f8c';
const DB = 'atlas_os_db';
const BASE_URL = 'https://sgp.cloud.appwrite.io/v1';

async function check() {
    const res = await fetch(`${BASE_URL}/databases/${DB}/collections/tasks`, {
        headers: { 'X-Appwrite-Project': PROJECT, 'X-Appwrite-Key': KEY }
    });
    if (res.ok) {
        const data = await res.json();
        console.log("Tasks Attributes:");
        console.log(JSON.stringify(data.attributes.map(a => `${a.key} (${a.type}, required: , array: ${a.required})`), null, 2));
    }
    
    const resP = await fetch(`${BASE_URL}/databases/${DB}/collections/projects`, {
        headers: { 'X-Appwrite-Project': PROJECT, 'X-Appwrite-Key': KEY }
    });
    if (resP.ok) {
        const dataP = await resP.json();
        console.log("Projects Attributes:");
        console.log(JSON.stringify(dataP.attributes.map(a => `${a.key} (${a.type}, required: ${a.required})`), null, 2));
    }
}
check();
