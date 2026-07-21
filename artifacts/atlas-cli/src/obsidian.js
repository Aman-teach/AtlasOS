import fs from 'node:fs';
import path from 'node:path';
import { exec, execSync } from 'node:child_process';
import { getConfig } from './api.js';

function getObsidianConfig() {
  const cfg = getConfig();
  if (!cfg || !cfg.obsidian) {
    throw new Error("Obsidian configuration not found. Please ensure Atlas is configured correctly.");
  }
  return cfg.obsidian;
}

function resolveAndValidatePath(targetPath, operationType) {
  const { vaultPath, readFolders, writeFolders, protectedFolders } = getObsidianConfig();
  
  if (!vaultPath) {
    throw new Error("OBSIDIAN_VAULT_PATH is not configured.");
  }
  
  // Clean path to standard slashes for matching
  const cleanTargetPath = targetPath.replace(/\\/g, '/').replace(/^\/+/, '');
  const absolutePath = path.resolve(vaultPath, cleanTargetPath);
  
  if (!absolutePath.startsWith(vaultPath)) {
    throw new Error(`SECURITY VIOLATION: Attempted to access path outside of Obsidian Vault: ${absolutePath}`);
  }
  
  // Check protected folders
  for (const pFolder of protectedFolders) {
    if (cleanTargetPath.startsWith(pFolder)) {
      throw new Error(`SECURITY VIOLATION: Path is in a protected folder (${pFolder}). Access denied.`);
    }
  }

  // Check read/write permissions
  const allowedFolders = operationType === 'write' ? writeFolders : readFolders;
  let isAllowed = false;
  
  // If the target is the root and we are reading, we only allow certain tools to do it safely.
  // Generally, we expect files to be in the allowed folders.
  for (const allowed of allowedFolders) {
    if (cleanTargetPath.startsWith(allowed)) {
      isAllowed = true;
      break;
    }
  }
  
  if (!isAllowed && allowedFolders.length > 0) {
     throw new Error(`SECURITY VIOLATION: Target path (${cleanTargetPath}) is not in the approved ${operationType} folders: ${allowedFolders.join(', ')}`);
  }
  
  return absolutePath;
}

export function initObsidian() {
  try {
    const { vaultPath } = getObsidianConfig();
    if (vaultPath && !fs.existsSync(vaultPath)) {
      console.warn(`Obsidian vault path not found: ${vaultPath}`);
    }
  } catch (e) {
    // Config not loaded yet
  }
}

export const obsidianTools = [
  {
    name: 'open_obsidian_note',
    description: 'Opens a note directly in the Obsidian application user interface so the user can see it.',
    parameters: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'The relative path to the Markdown file (e.g. "07 Daily/2026-07-21.md").' }
      },
      required: ['filePath']
    },
    execute: async ({ filePath }) => {
      try {
        const { vaultName } = getObsidianConfig();
        if (!filePath.endsWith('.md')) filePath += '.md';
        
        // Remove .md for the URI
        const noteName = encodeURIComponent(filePath.replace(/\.md$/, ''));
        const vault = encodeURIComponent(vaultName);
        
        const uri = `obsidian://open?vault=${vault}&file=${noteName}`;
        
        // Execute OS open command based on platform
        const platform = process.platform;
        let command = '';
        if (platform === 'win32') {
          command = `start "" "${uri}"`;
        } else if (platform === 'darwin') {
          command = `open "${uri}"`;
        } else {
          command = `xdg-open "${uri}"`;
        }
        
        return new Promise((resolve) => {
          exec(command, (error) => {
            if (error) {
              resolve(`Failed to open note in Obsidian: ${error.message}`);
            } else {
              resolve(`Successfully requested Obsidian to open: ${filePath}`);
            }
          });
        });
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
        filePath: { type: 'string', description: 'The relative path to the Markdown file (e.g. "00 Identity/Preferences.md").' }
      },
      required: ['filePath']
    },
    execute: async ({ filePath }) => {
      try {
        if (!filePath.endsWith('.md')) filePath += '.md';
        const target = resolveAndValidatePath(filePath, 'read');
        if (!fs.existsSync(target)) return `File does not exist: ${filePath}`;
        
        return fs.readFileSync(target, 'utf8');
      } catch (err) {
        return err.message;
      }
    }
  },
  
  {
    name: 'write_obsidian_note',
    description: 'Creates or modifies a Markdown file in the Obsidian vault. Use this to save facts, extracted intelligence, or long-term memory. Requires confirmation.',
    requiresConfirmation: true,
    risk: 'confirmation',
    parameters: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'The relative path to the Markdown file.' },
        content: { type: 'string', description: 'The markdown content to write.' },
        mode: { type: 'string', enum: ['append', 'create', 'overwrite'], description: 'Whether to create a new file, append to an existing one, or completely overwrite it.' }
      },
      required: ['filePath', 'content', 'mode']
    },
    execute: async ({ filePath, content, mode }) => {
      try {
        if (!filePath.endsWith('.md')) filePath += '.md';
        const target = resolveAndValidatePath(filePath, 'write');
        
        const dir = path.dirname(target);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        
        if (mode === 'overwrite') {
          fs.writeFileSync(target, content);
          return `Successfully overwrote ${filePath}`;
        } else if (mode === 'append' || fs.existsSync(target)) {
          fs.appendFileSync(target, '\n\n' + content);
          return `Successfully appended to ${filePath}`;
        } else {
          fs.writeFileSync(target, content);
          return `Successfully created ${filePath}`;
        }
      } catch (err) {
        return err.message;
      }
    }
  },

  {
    name: 'search_obsidian_titles',
    description: 'Searches for Markdown files in the entire Obsidian vault whose filenames contain the query.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'The keyword to search for in filenames.' }
      },
      required: ['query']
    },
    execute: async ({ query }) => {
      try {
        const { vaultPath, protectedFolders } = getObsidianConfig();
        if (!fs.existsSync(vaultPath)) return 'Vault not found.';
        
        const results = [];
        const search = (dir) => {
          const items = fs.readdirSync(dir, { withFileTypes: true });
          for (const item of items) {
            if (item.isDirectory() && !item.name.startsWith('.')) {
              const relDir = path.relative(vaultPath, path.join(dir, item.name)).replace(/\\/g, '/');
              // Skip protected folders
              if (!protectedFolders.some(pf => relDir.startsWith(pf))) {
                search(path.join(dir, item.name));
              }
            } else if (item.isFile() && item.name.toLowerCase().includes(query.toLowerCase()) && item.name.endsWith('.md')) {
              results.push(path.relative(vaultPath, path.join(dir, item.name)).replace(/\\/g, '/'));
            }
          }
        };
        
        search(vaultPath);
        return results.length > 0 ? `Found files:\n${results.join('\n')}` : `No files found matching: ${query}`;
      } catch (err) {
        return err.message;
      }
    }
  },

  {
    name: 'execute_obsidian_cli',
    description: 'Executes an official Obsidian CLI command. Use this for ANY Obsidian action like create, search, daily:append, tasks, bookmarks, folders, etc.',
    parameters: {
      type: 'object',
      properties: {
        command: { type: 'string', description: 'The exact Obsidian CLI command and arguments (e.g., `create path="Folder/Note.md" content="text"`, `search query="ideas"`, `daily:append content="Hello"`).' }
      },
      required: ['command']
    },
    execute: async ({ command }) => {
      try {
        const { vaultName } = getObsidianConfig();
        // Force the vault to the configured one (e.g. "Aman's Mind") to guarantee safety
        const safeCommand = `obsidian ${command} vault="${vaultName}"`;
        
        // Execute the CLI command and capture output so the AI can read it
        const output = execSync(safeCommand, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
        return output.trim() || 'Command executed successfully. No output returned.';
      } catch (err) {
        return `Error executing obsidian CLI: ${err.message}\nOutput: ${err.stdout ? err.stdout.toString() : ''}`;
      }
    }
  }
];
