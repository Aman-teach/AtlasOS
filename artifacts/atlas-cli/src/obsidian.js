import fs from 'node:fs';
import path from 'node:path';

// The absolute root that the AI is NEVER allowed to leave.
const VAULT_ROOT = "C:\\Users\\Aman Kumar\\OneDrive\\Documents\\Obsidian Vault\\Aman's Mind";

/**
 * Validates that a requested path is strictly inside the VAULT_ROOT.
 * Throws an error if there is any attempt at path traversal (../) or accessing outside files.
 */
function resolveAndValidatePath(targetPath) {
  // If targetPath is absolute, we check if it starts with VAULT_ROOT. 
  // But usually, we treat targetPath as relative to VAULT_ROOT.
  const absolutePath = path.resolve(VAULT_ROOT, targetPath);
  
  if (!absolutePath.startsWith(VAULT_ROOT)) {
    throw new Error(`SECURITY VIOLATION: Attempted to access path outside of Obsidian Vault: ${absolutePath}`);
  }
  
  return absolutePath;
}

export function initObsidian() {
  if (!fs.existsSync(VAULT_ROOT)) {
    // If the vault doesn't exist at all, something is very wrong, but we won't crash on init.
    // The tools will just fail gracefully when called.
    return;
  }
  
  const memoryDir = path.join(VAULT_ROOT, 'Atlas_Memory');
  if (!fs.existsSync(memoryDir)) fs.mkdirSync(memoryDir, { recursive: true });
  
  const factsDir = path.join(memoryDir, 'Facts');
  if (!fs.existsSync(factsDir)) fs.mkdirSync(factsDir, { recursive: true });
}

export const obsidianTools = [
  {
    name: 'list_obsidian_directory',
    description: 'Lists all files and folders inside a specific directory within your Obsidian vault. Use this to discover where things are stored. To view the root of the vault, pass an empty string "".',
    parameters: {
      type: 'object',
      properties: {
        dirPath: { type: 'string', description: 'The relative directory path to list (e.g. "", "Atlas_Memory", "Atlas_Memory/Facts").' }
      },
      required: ['dirPath']
    },
    execute: async ({ dirPath }) => {
      try {
        const target = resolveAndValidatePath(dirPath);
        if (!fs.existsSync(target)) return `Directory does not exist: ${dirPath}`;
        
        const stats = fs.statSync(target);
        if (!stats.isDirectory()) return `${dirPath} is a file, not a directory.`;
        
        const items = fs.readdirSync(target, { withFileTypes: true });
        const result = items.map(item => {
          return `${item.isDirectory() ? '📂 ' : '📄 '}${item.name}`;
        });
        
        return result.length > 0 ? result.join('\n') : 'Directory is empty.';
      } catch (err) {
        return err.message;
      }
    }
  },
  
  {
    name: 'search_obsidian_titles',
    description: 'Searches for Markdown files in the entire Obsidian vault whose filenames contain the query. To list ALL files recursively, pass an empty string "".',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'The keyword to search for in filenames. Leave empty to list all files.' }
      },
      required: ['query']
    },
    execute: async ({ query }) => {
      try {
        if (!fs.existsSync(VAULT_ROOT)) return 'Vault not found.';
        
        const results = [];
        const search = (dir) => {
          const items = fs.readdirSync(dir, { withFileTypes: true });
          for (const item of items) {
            // Skip hidden folders like .obsidian
            if (item.isDirectory() && !item.name.startsWith('.')) {
              search(path.join(dir, item.name));
            } else if (item.isFile() && item.name.toLowerCase().includes(query.toLowerCase()) && item.name.endsWith('.md')) {
              results.push(path.relative(VAULT_ROOT, path.join(dir, item.name)).replace(/\\/g, '/'));
            }
          }
        };
        
        search(VAULT_ROOT);
        return results.length > 0 ? `Found files:\n${results.join('\n')}` : `No files found matching: ${query}`;
      } catch (err) {
        return err.message;
      }
    }
  },
  
  {
    name: 'count_obsidian_notes',
    description: 'Counts the total number of Markdown files (.md) in your entire Obsidian vault recursively.',
    parameters: {
      type: 'object',
      properties: {}
    },
    execute: async () => {
      try {
        if (!fs.existsSync(VAULT_ROOT)) return 'Vault not found.';
        
        let count = 0;
        const countFiles = (dir) => {
          const items = fs.readdirSync(dir, { withFileTypes: true });
          for (const item of items) {
            if (item.isDirectory() && !item.name.startsWith('.')) {
              countFiles(path.join(dir, item.name));
            } else if (item.isFile() && item.name.endsWith('.md')) {
              count++;
            }
          }
        };
        
        countFiles(VAULT_ROOT);
        return `You have a total of ${count} notes in your Obsidian vault.`;
      } catch (err) {
        return err.message;
      }
    }
  },

  {
    name: 'search_obsidian_content',
    description: 'Deep searches the actual text contents of all Markdown files in the Obsidian vault for a specific keyword or phrase. Returns matching filenames and text snippets.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'The exact keyword or phrase to search for inside the files.' }
      },
      required: ['query']
    },
    execute: async ({ query }) => {
      try {
        if (!fs.existsSync(VAULT_ROOT)) return 'Vault not found.';
        if (!query || query.trim() === '') return 'ERROR: Query cannot be empty. Do NOT retry with an empty query. If you want to count files, use count_obsidian_notes. If you want to list files, use search_obsidian_titles with an empty string.';
        
        // Extract meaningful keywords from the query
        const stopWords = new Set(['what', 'is', 'my', 'the', 'a', 'an', 'in', 'on', 'at', 'to', 'for', 'of', 'and', 'are', 'do', 'does', 'did', 'have', 'has']);
        const keywords = query.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 2 && !stopWords.has(w));
        
        if (keywords.length === 0) return `ERROR: Query too generic, couldn't extract keywords from: ${query}. Try searching for a specific noun or verb.`;

        const matches = [];
        
        const scanDir = (dir) => {
          const items = fs.readdirSync(dir, { withFileTypes: true });
          for (const item of items) {
            if (item.isDirectory() && !item.name.startsWith('.')) {
              scanDir(path.join(dir, item.name));
            } else if (item.isFile() && item.name.endsWith('.md')) {
              const fullPath = path.join(dir, item.name);
              try {
                const content = fs.readFileSync(fullPath, 'utf8').toLowerCase();
                
                let score = 0;
                let firstIdx = -1;
                
                // Score the file based on how many unique keywords it contains
                for (const kw of keywords) {
                  const idx = content.indexOf(kw);
                  if (idx !== -1) {
                    score++;
                    if (firstIdx === -1) firstIdx = idx; // Save the location of the first match for the snippet
                  }
                }
                
                // Exact phrase match gives a massive score boost
                const exactIdx = content.indexOf(query.toLowerCase());
                if (exactIdx !== -1) {
                  score += 10;
                  firstIdx = exactIdx;
                }
                
                if (score > 0) {
                  const relPath = path.relative(VAULT_ROOT, fullPath).replace(/\\/g, '/');
                  matches.push({ relPath, fullPath, score, firstIdx });
                }
              } catch (e) {
                // Ignore read errors for individual files
              }
            }
          }
        };
        
        scanDir(VAULT_ROOT);
        
        if (matches.length === 0) {
          return `No files found containing any of these keywords: ${keywords.join(', ')}`;
        }
        
        // Sort by highest score, take top 10 matches to save context window
        matches.sort((a, b) => b.score - a.score);
        const topMatches = matches.slice(0, 10);
        
        const results = topMatches.map(m => {
           const rawContent = fs.readFileSync(m.fullPath, 'utf8'); // Read original case for display
           const start = Math.max(0, m.firstIdx - 400);
           const end = Math.min(rawContent.length, m.firstIdx + 400);
           let snippet = rawContent.substring(start, end).replace(/\n/g, ' ').trim();
           if (start > 0) snippet = '...' + snippet;
           if (end < rawContent.length) snippet = snippet + '...';
           return `[${m.relPath}]: "${snippet}"`;
        });
        
        return `Found ${results.length} relevant files for keywords (${keywords.join(', ')}):\n\n${results.join('\n\n')}`;
      } catch (err) {
        return err.message;
      }
    }
  },
  
  {
    name: 'read_obsidian_note',
    description: 'Reads the exact text content of a specific Markdown file in the Obsidian vault.',
    parameters: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'The relative path to the Markdown file (e.g. "Atlas_Memory/Facts/Preferences.md").' }
      },
      required: ['filePath']
    },
    execute: async ({ filePath }) => {
      try {
        if (!filePath.endsWith('.md')) filePath += '.md';
        const target = resolveAndValidatePath(filePath);
        if (!fs.existsSync(target)) return `File does not exist: ${filePath}`;
        
        return fs.readFileSync(target, 'utf8');
      } catch (err) {
        return err.message;
      }
    }
  },
  
  {
    name: 'write_obsidian_note',
    description: 'Creates or modifies a Markdown file in the Obsidian vault. Use this to save facts, extracted intelligence, or long-term memory.',
    parameters: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'The relative path to the Markdown file (e.g. "Atlas_Memory/Facts/Preferences.md").' },
        content: { type: 'string', description: 'The markdown content to write.' },
        mode: { type: 'string', enum: ['overwrite', 'append'], description: 'Whether to overwrite the file or append to it.' }
      },
      required: ['filePath', 'content', 'mode']
    },
    execute: async ({ filePath, content, mode }) => {
      try {
        if (!filePath.endsWith('.md')) filePath += '.md';
        const target = resolveAndValidatePath(filePath);
        
        // Ensure parent directory exists
        const dir = path.dirname(target);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        
        if (mode === 'append' && fs.existsSync(target)) {
          fs.appendFileSync(target, '\n\n' + content);
          return `Successfully appended to ${filePath}`;
        } else {
          fs.writeFileSync(target, content);
          return `Successfully wrote to ${filePath}`;
        }
      } catch (err) {
        return err.message;
      }
    }
  }
];
