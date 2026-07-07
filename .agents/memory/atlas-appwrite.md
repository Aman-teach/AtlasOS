---
name: Atlas Appwrite setup
description: Appwrite credentials and platform registration requirements for Atlas
---

# Appwrite Setup for Atlas

## Credentials (stored as env vars, not here)
- EXPO_PUBLIC_APPWRITE_ENDPOINT — set in shared environment
- EXPO_PUBLIC_APPWRITE_PROJECT_ID — set in shared environment
- Region: sgp.cloud.appwrite.io

## Platform registration required
The user must add platforms in Appwrite Console (Settings → Platforms):
1. **For Expo Go testing:** Add Android platform with package name `host.exp.Exponent`
2. **For production build:** Add Android platform with package name `com.atlas.app`
3. **For web preview:** Add Web platform with hostname from REPLIT_DEV_DOMAIN

**Why:** Appwrite enforces CORS and platform validation. Without the platform entry, all API calls fail with CORS errors. The CORS error visible in the web preview is due to missing web platform entry.

## OPENROUTER_API_KEY
Must be set in Replit Secrets (not env var — it's a secret). Used by:
- artifacts/api-server/src/routes/atlas.ts (only place it's used — never in Expo client)
