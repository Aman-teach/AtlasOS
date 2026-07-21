export function buildDatabaseTools(cfg, request) {

  async function listDocs(collection, queries = []) {
    // Stripping out custom query limits because Appwrite 1.5+ REST API 
    // throws syntax errors if queries[] array isn't formatted perfectly.
    // Default limit of 25 is plenty for the AI.
    const url = `${cfg.endpoint}/databases/${cfg.databaseId}/collections/${collection}/documents`;
    const json = await request(url);
    return json.documents || [];
  }

  async function createDoc(collection, data) {
    // Generate Appwrite permissions array so the document is visible to the user in the web app
    const permissions = [
      `read("user:${cfg.userId}")`,
      `update("user:${cfg.userId}")`,
      `delete("user:${cfg.userId}")`
    ];

    return request(`${cfg.endpoint}/databases/${cfg.databaseId}/collections/${collection}/documents`, {
      method: 'POST',
      body: JSON.stringify({ documentId: 'unique()', data, permissions }),
    });
  }

  async function patchDoc(collection, id, data) {
    return request(`${cfg.endpoint}/databases/${cfg.databaseId}/collections/${collection}/documents/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ data }),
    });
  }

  return [
    {
      name: 'get_stats',
      description: "Fetches the user's overall productivity stats (total completed tasks, total focus session minutes, total logged habits). Use this when the user asks to see their stats.",
      parameters: { type: 'object', properties: {} },
      execute: async () => {
        try {
          const [tasks, logs, focus] = await Promise.all([
            listDocs('tasks'),
            listDocs('habit_logs'),
            listDocs('focus_sessions')
          ]);
          
          const completedTasks = tasks.filter(t => t.status === 'done').length;
          const completedHabits = logs.filter(l => ['completed', 'done'].includes(l.completionStatus || l.status)).length;
          const totalFocusMinutes = focus.reduce((acc, curr) => acc + (Number(curr.plannedMin) || 0), 0);

          return JSON.stringify({
            completedTasksTotal: completedTasks,
            pendingTasksTotal: tasks.length - completedTasks,
            habitsLoggedTotal: completedHabits,
            focusSessionsTotal: focus.length,
            focusMinutesTotal: totalFocusMinutes
          });
        } catch (err) {
          return `Failed to fetch stats: ${err.message}`;
        }
      }
    },
    {
      name: 'query_database',
      description: 'Queries the Appwrite database for records. Collections available: "tasks", "habits", "habit_logs", "projects", "goals", "focus_sessions", "captures", "intelligence_artifacts", "graph_edges". Returns a list of documents.',
      parameters: {
        type: 'object',
        properties: {
          collection: { type: 'string', description: 'The collection ID to query (e.g., "tasks", "habits").' },
          limit: { type: 'number', description: 'Max number of records to return (default 10).' }
        },
        required: ['collection']
      },
      execute: async (args) => {
        try {
          const docs = await listDocs(args.collection, [`limit(${args.limit || 10})`]);
          return JSON.stringify(docs, null, 2).slice(0, 5000);
        } catch (err) {
          console.error(`\n[DB ERROR] ${err.message}`);
          return `Query failed: ${err.message}`;
        }
      }
    },
    {
      name: 'create_record',
      description: 'Creates a new record in the Appwrite database. For tasks, use this tool.',
      parameters: {
        type: 'object',
        properties: {
          collection: { type: 'string', description: 'Collection ID (e.g. "tasks")' },
          title: { type: 'string' },
          status: { type: 'string' },
          priority: { type: 'string' },
          lifeAreaId: { type: 'string' },
          tagIds: { type: 'array', items: { type: 'string' } },
          scheduledFor: { type: 'string' },
          notes: { type: 'string' },
          sessionCount: { type: 'number', description: 'Number of pomodoro blocks' },
          sessionDurationMin: { type: 'number', description: 'Minutes per block' }
        },
        required: ['collection', 'title']
      },
      execute: async (args) => {
        try {
          const { collection, ...data } = args;
          
          // Intelligent defaults for flaky LLMs
          if (collection === 'tasks') {
            if (!data.title) {
              let t = data.notes ? data.notes.split('.')[0].trim() : 'Untitled Task';
              // If title is too long or contains pomodoro stuff, truncate it
              if (t.toLowerCase().includes(' for ')) t = t.split(/ for /i)[0].trim();
              if (t.toLowerCase().includes(' 4x ') || t.toLowerCase().includes(' 4× ')) t = t.split(/ 4[xX×] /i)[0].trim();
              data.title = t;
            }
            if (!data.status) data.status = 'todo';
            if (!data.priority) data.priority = 'medium';
            if (!data.leverageScore) {
              data.leverageScore = data.priority === 'high' ? 80 : data.priority === 'medium' ? 50 : 20;
            }
            if (!data.scheduledFor) data.scheduledFor = new Date().toISOString();
            
            // Auto-tagging & Smart ID Resolution: Convert human-readable strings to real Appwrite Document IDs
            try {
              const [allTags, allAreas] = await Promise.all([
                listDocs('tags', ['limit(100)']).catch(() => []),
                listDocs('life_areas', ['limit(100)']).catch(() => [])
              ]);
              
              // Smart Resolution: If LLM outputted strings, convert them to IDs
              if (data.tagIds && Array.isArray(data.tagIds)) {
                data.tagIds = data.tagIds.map(tagStr => {
                  const found = allTags.find(t => t.name.toLowerCase() === tagStr.toLowerCase() || t.$id === tagStr);
                  return found ? found.$id : tagStr;
                });
              }
              if (data.lifeAreaId) {
                const foundArea = allAreas.find(a => a.name.toLowerCase() === data.lifeAreaId.toLowerCase() || a.$id === data.lifeAreaId);
                if (foundArea) data.lifeAreaId = foundArea.$id;
              }

              // Auto-tagging fallback: If LLM completely forgot them, extract from text
              const fullText = `${data.title} ${data.notes || ''}`.toLowerCase();
              if (!data.tagIds || data.tagIds.length === 0) {
                data.tagIds = allTags.filter(t => fullText.includes(t.name.toLowerCase())).map(t => t.$id);
              }
              if (!data.lifeAreaId) {
                const foundArea = allAreas.find(a => fullText.includes(a.name.toLowerCase()));
                if (foundArea) data.lifeAreaId = foundArea.$id;
              }
            } catch (e) {
              // ignore errors
            }

            // Appwrite doesn't have a lifeAreaId column, it's stored inside tagIds
            if (data.lifeAreaId) {
              data.tagIds = Array.isArray(data.tagIds) ? data.tagIds : [];
              data.tagIds.push(`lifeAreaId:${data.lifeAreaId}`);
              delete data.lifeAreaId;
            }

            // Extract pomodoro blocks from notes if the LLM failed to output them as JSON properties
            // Support 'x', 'X', '*', and unicode multiplication sign '×'
            if (!data.sessionCount && data.notes) {
              const match = data.notes.match(/(\d+)\s*[xX\*×]\s*(\d+)\s*m/i);
              if (match) {
                data.sessionCount = parseInt(match[1], 10);
                data.sessionDurationMin = parseInt(match[2], 10);
              }
            }

            // Automatically construct the ATLAS_EXTRAS payload for pomodoros
            if (data.sessionCount || data.sessionDurationMin) {
              const count = data.sessionCount || 1;
              const dur = data.sessionDurationMin || 25;
              const extras = { sessionCount: count, sessionDurationMin: dur };
              data.notes = `${data.notes || ''}\n\n<!--ATLAS_EXTRAS:${JSON.stringify(extras)}-->`.trim();
              
              // Officially map to the Web App's native Appwrite attributes so the UI renders it!
              data.defaultFocusMin = dur;
              data.estimateMin = dur * count;

              delete data.sessionCount;
              delete data.sessionDurationMin;
            }
          }

          const doc = await createDoc(collection, data);
          return `Created record successfully. ID: ${doc.$id}`;
        } catch (err) {
          console.error(`\n[DB ERROR] ${err.message}`);
          return `Create failed: ${err.message}`;
        }
      }
    },
    {
      name: 'update_record',
      description: 'Updates an existing record in the database by its ID. Use this to update Pomodoro counts, change task status to "done", etc.',
      parameters: {
        type: 'object',
        properties: {
          collection: { type: 'string', description: 'Collection ID (e.g. "tasks")' },
          documentId: { type: 'string', description: 'The exact $id of the document.' },
          status: { type: 'string' },
          notes: { type: 'string' }
        },
        required: ['collection', 'documentId']
      },
      execute: async (args) => {
        try {
          const { collection, documentId, ...data } = args;
          await patchDoc(collection, documentId, data);
          return `Updated record ${documentId} successfully.`;
        } catch (err) {
          return `Update failed: ${err.message}`;
        }
      }
    }
  ];
}
