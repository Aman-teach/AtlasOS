---
name: Atlas storage namespacing
description: How Atlas AsyncStorage keys are namespaced to prevent cross-user leakage
---

# Atlas Storage Namespacing

All AsyncStorage keys are namespaced by user ID:
`@atlas:{userId}:{dataType}`

## How it works
- `storage.initStorage(userId)` called on login (in AtlasContext, when user changes)
- `storage.clearStorageUser()` called on logout (resets to 'anon' prefix)
- All key generators are functions: `K.tasks()` not `K.tasks`

## Key functions
- `initStorage(userId: string)` — sets global prefix for all subsequent operations
- `clearStorageUser()` — resets prefix to 'anon'
- Both exported from artifacts/atlas/services/storage.ts

**Why:** Without namespacing, user A logging out and user B logging in on same device would see user A's data (AsyncStorage is device-global). The namespace ensures each Appwrite user ID has isolated storage.

**How to apply:** Any new storage category must use the key factory pattern `() => key('name')` not a string literal.
