import os from 'node:os';
import fs from 'node:fs/promises';

export const listDirectory = {
  name: 'list_directory',
  description: 'Safely lists all files and folders in a given directory path. Use this to understand the project structure.',
  parameters: {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: 'Absolute or relative directory path (e.g., "." for current directory).'
      }
    },
    required: ['path']
  },
  execute: async (args) => {
    try {
      const targetPath = args.path || '.';
      const files = await fs.readdir(targetPath, { withFileTypes: true });
      const result = files.map(f => `${f.isDirectory() ? '[DIR]' : '[FILE]'} ${f.name}`).join('\n');
      return result || 'Directory is empty.';
    } catch (err) {
      return `Failed to list directory: ${err.message}`;
    }
  }
};

export const getSystemInfo = {
  name: 'get_system_info',
  description: 'Returns safe, read-only information about the user\'s operating system and environment.',
  parameters: {
    type: 'object',
    properties: {},
    required: []
  },
  execute: async () => {
    return `Platform: ${os.platform()} ${os.release()}
Architecture: ${os.arch()}
Memory: ${Math.round(os.totalmem() / 1024 / 1024 / 1024)}GB
Home Directory: ${os.homedir()}`;
  }
};

export const readFile = {
  name: 'read_file',
  description: 'Reads the entire text content of any local file (including Obsidian notes, code files, and documents). Use this when you are given an absolute file path and need to read it.',
  parameters: {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: 'Absolute or relative path to the file.'
      }
    },
    required: ['path']
  },
  execute: async (args) => {
    try {
      const content = await fs.readFile(args.path, 'utf8');
      return content.slice(0, 5000); // Limit output so LLM doesn't crash on huge files
    } catch (err) {
      return `Failed to read file: ${err.message}`;
    }
  }
};
