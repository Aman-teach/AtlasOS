import { initApi, request } from './src/api.js';

initApi({
  endpoint: 'https://sgp.cloud.appwrite.io/v1', 
  projectId: '6a4b75b7003d538d3d92', 
  databaseId: 'atlas_os_db', 
  apiKey: 'standard_9f3f64b1893c5620065e399b5b33410c64a60b1629b4f6fe93e48d5dbe2fc0975e09d4f5e7312b7a94b1573992b969a5b3ffe8a513150ef84aa72d804826e02b03018a3e61116663605ea14ec73970078c98ed596d3e8136bc8afe7a26c5a5029c4a50b5a90994bc40cc6dde728c99c1b602369fd375171b4f9b5a30323b8f8c'
});

async function listDocs(collection, queries = []) {
  let url = `https://sgp.cloud.appwrite.io/v1/databases/atlas_os_db/collections/${collection}/documents`;
  if (queries.length > 0) {
    const queryParams = queries.map(q => {
      const m = q.match(/^(\w+)\((.*)\)$/);
      if (m) {
        const [, method, args] = m;
        const values = args.split(',').map(a => {
          a = a.trim();
          if (/^\d+$/.test(a)) return parseInt(a, 10);
          if (a.startsWith('"') && a.endsWith('"')) return a.slice(1, -1);
          if (a.startsWith("'") && a.endsWith("'")) return a.slice(1, -1);
          return a;
        });
        return `queries[]=${encodeURIComponent(JSON.stringify({ method, values }))}`;
      }
      return `queries[]=${encodeURIComponent(q)}`;
    }).join('&');
    url += '?' + queryParams;
  }
  const json = await request(url);
  return json.documents || [];
}

async function run() {
  const docs = await listDocs('tasks', ['orderDesc("$createdAt")', 'limit(1)']);
  console.log(JSON.stringify(docs[0], null, 2));
}

run().catch(console.error);
