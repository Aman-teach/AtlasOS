import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import { getUserPrefs } from './api.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Helper to parse the api-server .env file
function getApiServerEnv() {
  const envPath = path.join(ROOT, '..', 'api-server', '.env');
  if (!fs.existsSync(envPath)) return {};
  
  const content = fs.readFileSync(envPath, 'utf8');
  const env = {};
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const idx = trimmed.indexOf('=');
      if (idx !== -1) {
        env[trimmed.substring(0, idx)] = trimmed.substring(idx + 1);
      }
    }
  }
  return env;
}

export async function getCalendarEvents() {
  const apiEnv = getApiServerEnv();
  const { getConfig } = await import('./api.js');
  const cfg = getConfig();
  
  const serverApiKey = apiEnv.APPWRITE_API_KEY || cfg.apiKey;
  const res = await fetch(`${cfg.endpoint}/users/${cfg.userId}/prefs`, {
    headers: {
      'Content-Type': 'application/json',
      'X-Appwrite-Project': cfg.projectId,
      'X-Appwrite-Key': serverApiKey,
    }
  });
  
  if (!res.ok) {
    throw new Error("Failed to fetch user preferences for calendar.");
  }
  
  const prefs = await res.json();
  
  if (!prefs || !prefs.googleRefreshToken) {
    throw new Error("Google Calendar not connected. Connect it through the Atlas mobile app first!");
  }

  const clientId = apiEnv.GOOGLE_WEB_CLIENT_ID;
  const clientSecret = apiEnv.GOOGLE_WEB_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error("Missing GOOGLE_WEB_CLIENT_ID or SECRET in api-server/.env");
  }

  const auth = new OAuth2Client(clientId, clientSecret);
  auth.setCredentials({ refresh_token: prefs.googleRefreshToken });

  const calendar = google.calendar({ version: "v3", auth });

  // Get start and end of today
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  const response = await calendar.events.list({
    calendarId: 'primary',
    timeMin: startOfDay.toISOString(),
    timeMax: endOfDay.toISOString(),
    maxResults: 100,
    singleEvents: true,
    orderBy: 'startTime',
  });

  return response.data.items || [];
}
