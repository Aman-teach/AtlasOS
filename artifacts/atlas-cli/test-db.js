const fetch = require('node:fetch');
const endpoint = 'https://sgp.cloud.appwrite.io/v1';
const projectId = '6a4b75b7003d538d3d92';
const databaseId = 'atlas_os_db';
const apiKey = process.env.APPWRITE_API_KEY;

async function check() {
  const today = new Date().toISOString().slice(0, 10);
  const limitQ = encodeURIComponent(JSON.stringify({method:'limit',values:[20]}));
  const url = `${endpoint}/databases/${databaseId}/collections/habit_logs/documents?queries[]=${limitQ}`;
  const res = await fetch(url, {headers: {'X-Appwrite-Project': projectId, 'X-Appwrite-Key': apiKey}});
  const d = await res.json();
  d.documents.forEach(doc => {
    if (doc.date.startsWith(today)) {
      console.log('habitId:', doc.habitId, 'date:', doc.date, 'status:', doc.completionStatus, 'id:', doc.$id);
    }
  });
}
check();