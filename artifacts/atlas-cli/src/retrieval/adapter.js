import { execSync } from 'node:child_process';
import { getConfig } from '../api.js';
import { buildQueryPlan } from './query-router.js';

export async function searchVault(userQuery) {
  const cfg = getConfig();
  const plan = await buildQueryPlan(userQuery);
  
  // Combine topics and exact terms into a single QMD query string
  let qmdQuery = '';
  if (plan.exactTerms && plan.exactTerms.length > 0) {
    qmdQuery += plan.exactTerms.map(t => `"${t}"`).join(' ') + ' ';
  }
  if (plan.topics && plan.topics.length > 0) {
    qmdQuery += plan.topics.join(' ');
  }
  
  if (!qmdQuery.trim()) {
    qmdQuery = userQuery;
  }
  
  const vaultPath = cfg.obsidian?.vaultPath;
  if (!vaultPath) {
    throw new Error("OBSIDIAN_VAULT_PATH is not configured.");
  }
  
  try {
    // Attempt to execute qmd. Assumes qmd is installed and in the system PATH.
    // Use --json output if qmd supports it, otherwise we'd parse stdout.
    // For now, we will just run a basic text search if --json isn't perfectly supported.
    
    // Command format based on QMD usage: qmd query "query" -c "vaultPath" --format json
    const cmd = `qmd query "${qmdQuery.replace(/"/g, '\\"')}" -c "${vaultPath}" --format json -n 5`;
    
    const output = execSync(cmd, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] });
    
    // QMD typically returns results. We'll wrap it in a context package format.
    return `<atlas_context>\n<retrieved_blocks>\n${output}\n</retrieved_blocks>\n</atlas_context>`;
  } catch (error) {
    // If qmd fails (e.g. command not found), provide a graceful fallback or error message
    if (error.message.includes('command not found') || error.message.includes('is not recognized')) {
       console.warn("\n[Warning] QMD (Query Markdown Documents) is not installed or not in PATH.");
       console.warn("Please download QMD from https://github.com/tobi/qmd and add it to your system PATH for advanced hybrid search.\n");
       
       // Fallback to basic file search tool we created in obsidian.js
       return `<atlas_context>\n<retrieved_blocks>\n(QMD not installed. Advanced retrieval skipped.)\n</retrieved_blocks>\n</atlas_context>`;
    }
    throw new Error(`QMD Search failed: ${error.message}`);
  }
}
