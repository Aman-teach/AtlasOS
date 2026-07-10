import { Router } from "express";
import { google } from "googleapis";
import { OAuth2Client } from "google-auth-library";
import { Client, Users } from "node-appwrite";
import { logger } from "../lib/logger";

const router = Router();

// Appwrite Admin SDK setup
const client = new Client()
    .setEndpoint(process.env.APPWRITE_ENDPOINT || '')
    .setProject(process.env.APPWRITE_PROJECT_ID || '')
    .setKey(process.env.APPWRITE_API_KEY || '');

const users = new Users(client);

// Google OAuth setup
const oauth2Client = new OAuth2Client(
    process.env.GOOGLE_WEB_CLIENT_ID,
    process.env.GOOGLE_WEB_CLIENT_SECRET,
    // The redirect URI must match exactly what Expo sends (typically just postmessage or the auth.expo.io link, but we are exchanging the code directly so redirect_uri isn't strictly needed if we use postmessage, wait, we do need it if standard flow)
    'https://auth.expo.io/@amankumar/atlas' // guessing based on standard expo go
);

router.post("/connect", async (req, res) => {
    try {
        const { code, codeVerifier, redirectUri, userId } = req.body;
        
        if (!code || !userId) {
            return res.status(400).json({ error: "Missing code or userId" });
        }

        // We dynamically set the redirect URI to whatever the client used to get the code
        const dynamicOauth2Client = new OAuth2Client(
            process.env.GOOGLE_WEB_CLIENT_ID,
            process.env.GOOGLE_WEB_CLIENT_SECRET,
            redirectUri
        );

        logger.info({ code, codeVerifier, redirectUri }, "Exchanging code for token");

        const { tokens } = await dynamicOauth2Client.getToken({
            code,
            codeVerifier
        });
        
        if (tokens.refresh_token) {
            try {
                const currentPrefs = await users.getPrefs(userId);
                await users.updatePrefs(userId, {
                    ...currentPrefs,
                    googleRefreshToken: tokens.refresh_token
                });
            } catch (e) {
                logger.warn({ userId }, "Could not save to Appwrite, user might be in local mode");
            }
            return res.json({ success: true, refreshToken: tokens.refresh_token });
        } else {
            return res.status(400).json({ error: "No refresh token returned. User might need to disconnect and reconnect to force consent." });
        }
    } catch (error) {
        logger.error({ err: error }, "Failed to connect calendar");
        res.status(500).json({ error: "Failed to connect calendar" });
    }
});

// Helper to get authenticated Google Calendar client
async function getCalendarClient(userId: string, clientRefreshToken?: string) {
    logger.info({ userId }, "Fetching calendar client for user");
    let refreshToken = clientRefreshToken;
    
    if (!refreshToken) {
        try {
            const prefs = await users.getPrefs(userId);
            refreshToken = prefs.googleRefreshToken;
        } catch (e) {
            logger.warn({ userId }, "Failed to get user prefs for calendar");
        }
    }
    
    if (!refreshToken) throw new Error("Google Calendar not connected");

    const auth = new OAuth2Client(
        process.env.GOOGLE_WEB_CLIENT_ID,
        process.env.GOOGLE_WEB_CLIENT_SECRET
    );
    auth.setCredentials({ refresh_token: refreshToken });
    return google.calendar({ version: "v3", auth });
}

router.post("/read", async (req, res) => {
    try {
        const { userId, timeMin, timeMax, refreshToken } = req.body;
        const calendar = await getCalendarClient(userId, refreshToken);
        
        const response = await calendar.events.list({
            calendarId: 'primary',
            timeMin: timeMin || new Date().toISOString(),
            timeMax: timeMax,
            maxResults: 50,
            singleEvents: true,
            orderBy: 'startTime',
        });
        
        res.json({ events: response.data.items || [] });
    } catch (error: any) {
        logger.error({ err: error }, "Failed to read calendar");
        res.status(500).json({ error: error.message });
    }
});

router.post("/create", async (req, res) => {
    try {
        const { userId, title, startTime, endTime, description, refreshToken } = req.body;
        const calendar = await getCalendarClient(userId, refreshToken);
        
        const response = await calendar.events.insert({
            calendarId: 'primary',
            requestBody: {
                summary: title,
                description,
                start: { dateTime: startTime },
                end: { dateTime: endTime },
            },
        });
        
        res.json({ event: response.data });
    } catch (error: any) {
        logger.error({ err: error }, "Failed to create calendar event");
        res.status(500).json({ error: error.message });
    }
});

export default router;
