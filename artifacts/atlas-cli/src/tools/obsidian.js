import fs from 'node:fs/promises';
import path from 'node:path';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';

const execAsync = promisify(exec);

// Hardcoded based on user settings
const OBSIDIAN_VAULT_PATH = `C:\\Users\\Aman Kumar\\OneDrive\\Documents\\Obsidian Vault\\Aman's Mind`;

export const searchObsidianNotes = {
  name: 'search_obsidian_notes',
  description: 'Searches across ALL Obsidian notes for a specific topic. DO NOT use this if you already know the absolute file path (use read_file instead).',
  parameters: {
    type: 'object',
    properties: {
      query: {
        type: 'string',
        description: 'A short, specific keyword or phrase to search for (e.g. "mind journal"). DO NOT use full sentences as the query.'
      }
    },
    required: ['query']
  },
  execute: async (args) => {
    try {
      // Use powershell Select-String to search all .md files in the vault recursively
      // We escape single quotes for PowerShell
      const safeQuery = args.query.replace(/'/g, "''");
      
      const cmd = `powershell -Command "Get-ChildItem -Path '${OBSIDIAN_VAULT_PATH}' -Filter *.md -Recurse | Select-String -Pattern '${safeQuery}' -AllMatches | Select-Object -First 10 | ForEach-Object { \\"File: \\" + $_.Filename + \\"\\\`nLine: \\" + $_.Line }"`
      
      const { stdout } = await execAsync(cmd);
      
      if (!stdout || stdout.trim() === '') {
        return `No notes found matching "${args.query}".`;
      }
      
      return `Found the following snippets in your Obsidian notes:\n\n${stdout.slice(0, 4000)}`;
    } catch (err) {
      // If it fails (e.g. no files match, Select-String throws an error)
      return `No notes found matching "${args.query}" or search failed.`;
    }
  }
};

export const readObsidianNote = {
  name: 'read_obsidian_note',
  description: 'Reads the entire content of a specific Obsidian note by its title. Use this when the user asks to read or see what is written in a specific note.',
  parameters: {
    type: 'object',
    properties: {
      title: {
        type: 'string',
        description: 'The title of the note (e.g., "The mind journal"). Do not include .md extension.'
      }
    },
    required: ['title']
  },
  execute: async (args) => {
    try {
      const safeTitle = args.title.replace(/'/g, "''");
      // Use Where-Object for a case-insensitive check of the BaseName (title without extension)
      const cmd = `powershell -Command "$file = Get-ChildItem -Path '${OBSIDIAN_VAULT_PATH}' -Filter *.md -Recurse | Where-Object { $_.BaseName -like '*${safeTitle}*' } | Select-Object -First 1; if ($file) { Get-Content $file.FullName -Raw } else { Write-Output 'NOT_FOUND' }"`;
      
      const { stdout } = await execAsync(cmd);
      
      if (stdout.trim() === 'NOT_FOUND' || !stdout) {
        return `Could not find a note named "${args.title}" in the vault.`;
      }
      
      return stdout.slice(0, 5000);
    } catch (err) {
      return `Failed to read note: ${err.message}`;
    }
  }
};
