import AsyncStorage from '@react-native-async-storage/async-storage';

export const AW_BASE_URL = 'http://localhost:5600/api/0';

export interface AWEvent {
    id: number;
    timestamp: string;
    duration: number;
    data: {
        app?: string;
        title?: string;
        url?: string;
    };
}

export interface AWBucket {
    id: string;
    created: string;
    name?: string;
    type: string;
    client: string;
    hostname: string;
}

export const fetchBuckets = async (): Promise<AWBucket[]> => {
    try {
        const response = await fetch(`${AW_BASE_URL}/buckets/`);
        if (!response.ok) return [];
        const data = await response.json();
        // The API returns an object with bucket IDs as keys
        return Object.keys(data).map(key => data[key]);
    } catch (error) {
        console.error('Error fetching ActivityWatch buckets:', error);
        return [];
    }
};

export const getWindowBucketId = async (): Promise<string | null> => {
    const buckets = await fetchBuckets();
    // Usually aw-watcher-window_HOSTNAME
    const windowBucket = buckets.find(b => b.type === 'currentwindow');
    return windowBucket ? windowBucket.id : null;
};

export const getWebBucketIds = async (): Promise<string[]> => {
    const buckets = await fetchBuckets();
    return buckets.filter(b => b.type === 'web.tab.current').map(b => b.id);
};

export const getEvents = async (bucketId: string, startTime: Date, endTime: Date): Promise<AWEvent[]> => {
    try {
        const startStr = startTime.toISOString();
        const endStr = endTime.toISOString();
        const url = `${AW_BASE_URL}/buckets/${bucketId}/events?start=${startStr}&end=${endStr}`;
        const response = await fetch(url);
        if (!response.ok) return [];
        return await response.json();
    } catch (error) {
        console.error('Error fetching ActivityWatch events:', error);
        return [];
    }
};

export type ActivityCategory = 'Focus' | 'Learning' | 'Admin' | 'Entertainment' | 'Uncategorized';

export interface AppMapping {
    app: string;
    category: ActivityCategory;
}

import { Task } from '@/types/atlas';
import { getTasks } from '@/services/storage';

export interface DailyActivitySummary {
    totalMinutes: number;
    categories: Record<ActivityCategory, number>;
    topApps: { app: string; durationMinutes: number; category: ActivityCategory }[];
    topWebsites: { domain: string; durationMinutes: number; category: ActivityCategory }[];
    uncategorizedApps: { app: string; durationMinutes: number }[];
    alignmentScore: number; // 0-100
    timelineEvents: { app: string; category: ActivityCategory; start: string; duration: number }[];
    completedTasks: { title: string; completedAt: string }[];
}

// Default mappings to bootstrap the system
const DEFAULT_MAPPINGS: Record<string, ActivityCategory> = {
    'Code': 'Focus', 'Cursor': 'Focus', 'Windsurf': 'Focus', 'Antigravity': 'Focus', 'WindowsTerminal': 'Focus', 'cmd': 'Focus', 'powershell': 'Focus', 'Figma': 'Focus',
    'Obsidian': 'Learning', 'Notion': 'Learning',
    'Telegram': 'Admin', 'Discord': 'Admin', 'Slack': 'Admin', 'Mail': 'Admin',
    'YouTube': 'Entertainment', 'Netflix': 'Entertainment', 'Instagram': 'Entertainment', 'Steam': 'Entertainment', 'EpicGamesLauncher': 'Entertainment'
};

export const getAppMappings = async (): Promise<Record<string, ActivityCategory>> => {
    try {
        const stored = await AsyncStorage.getItem('@atlas:aw_mappings');
        if (stored) {
            return { ...DEFAULT_MAPPINGS, ...JSON.parse(stored) };
        }
    } catch (e) { }
    return DEFAULT_MAPPINGS;
};

export const setAppMapping = async (app: string, category: ActivityCategory) => {
    const mappings = await getAppMappings();
    mappings[app] = category;
    await AsyncStorage.setItem('@atlas:aw_mappings', JSON.stringify(mappings));
};

export const categorizeActivity = (events: AWEvent[], mappings: Record<string, ActivityCategory>, completedTasks: Task[] = []): DailyActivitySummary => {
    const categoryTotals: Record<ActivityCategory, number> = {
        Focus: 0, Learning: 0, Admin: 0, Entertainment: 0, Uncategorized: 0
    };
    
    const appDurations: Record<string, number> = {};
    const webDurations: Record<string, number> = {};
    const timelineEvents: { app: string; category: ActivityCategory; start: string; duration: number }[] = [];

    const BROWSER_EXECUTABLES = ['brave.exe', 'chrome.exe', 'msedge.exe', 'firefox.exe', 'safari', 'iexplore.exe', 'opera.exe'];

    for (const event of events) {
        let name = event.data.app || 'Unknown';
        const url = event.data.url || '';
        const durationSec = event.duration || 0;
        
        if (durationSec > 3600 * 2) continue; // Skip events longer than 2 hours (likely AFK)

        let isWeb = false;
        if (url) {
            // It's a web event! Extract domain.
            try {
                const parsedUrl = new URL(url);
                name = parsedUrl.hostname.replace(/^www\./, '');
                isWeb = true;
            } catch (e) {
                // Invalid URL fallback
                name = 'Unknown Website';
            }
        } else if (BROWSER_EXECUTABLES.includes(name.toLowerCase())) {
            // It's a window event for a browser, skip it to avoid overlap!
            continue;
        }

        if (isWeb) {
            webDurations[name] = (webDurations[name] || 0) + durationSec;
        } else {
            appDurations[name] = (appDurations[name] || 0) + durationSec;
        }

        let category: ActivityCategory = 'Uncategorized';
        for (const [key, cat] of Object.entries(mappings)) {
            if (name.toLowerCase().includes(key.toLowerCase())) {
                category = cat;
                break;
            }
        }
        
        timelineEvents.push({ app: name, category, start: event.timestamp, duration: durationSec });
    }

    let totalSec = 0;
    
    const processDurations = (durations: Record<string, number>) => {
        return Object.entries(durations).map(([app, sec]) => {
            let category: ActivityCategory = 'Uncategorized';
            for (const [key, cat] of Object.entries(mappings)) {
                if (app.toLowerCase().includes(key.toLowerCase())) {
                    category = cat;
                    break;
                }
            }
            categoryTotals[category] += sec;
            totalSec += sec;
            return { app, durationMinutes: Math.round(sec / 60), category };
        });
    };

    const topAppsList = processDurations(appDurations);
    const topWebsitesList = processDurations(webDurations).map(w => ({ domain: w.app, durationMinutes: w.durationMinutes, category: w.category }));

    // Calculate Alignment Score
    // Rule: We only care if Focus time is justified by completed Tasks.
    // Let's assume each task justifies 45 minutes of Focus time.
    let alignmentScore = 100;
    const focusMinutes = Math.round(categoryTotals.Focus / 60);
    if (focusMinutes > 30) {
        const taskMinutes = completedTasks.length * 45; // 45 mins per task
        if (taskMinutes < focusMinutes) {
            alignmentScore = Math.round((taskMinutes / focusMinutes) * 100);
        }
    }

    return {
        totalMinutes: Math.round(totalSec / 60),
        categories: {
            Focus: Math.round(categoryTotals.Focus / 60),
            Learning: Math.round(categoryTotals.Learning / 60),
            Admin: Math.round(categoryTotals.Admin / 60),
            Entertainment: Math.round(categoryTotals.Entertainment / 60),
            Uncategorized: Math.round(categoryTotals.Uncategorized / 60),
        },
        topApps: topAppsList.sort((a, b) => b.durationMinutes - a.durationMinutes).slice(0, 15),
        topWebsites: topWebsitesList.sort((a, b) => b.durationMinutes - a.durationMinutes).slice(0, 15),
        uncategorizedApps: [...topAppsList, ...topWebsitesList.map(w => ({ app: w.domain, durationMinutes: w.durationMinutes, category: w.category }))]
            .filter(a => a.category === 'Uncategorized')
            .sort((a, b) => b.durationMinutes - a.durationMinutes),
        alignmentScore,
        timelineEvents,
        completedTasks: completedTasks.map(t => ({ title: t.title, completedAt: t.completedAt! }))
    };
};

export const fetchTodayActivity = async (): Promise<DailyActivitySummary | null> => {
    const windowBucketId = await getWindowBucketId();
    const webBucketIds = await getWebBucketIds();
    
    // If absolutely no buckets, return null
    if (!windowBucketId && webBucketIds.length === 0) return null;

    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date();
    end.setHours(23, 59, 59, 999);

    let allEvents: AWEvent[] = [];
    if (windowBucketId) {
        const windowEvents = await getEvents(windowBucketId, start, end);
        allEvents = allEvents.concat(windowEvents);
    }
    for (const webId of webBucketIds) {
        const webEvents = await getEvents(webId, start, end);
        allEvents = allEvents.concat(webEvents);
    }

    const mappings = await getAppMappings();
    
    // Fetch tasks completed today
    const allTasks = await getTasks();
    const completedTasks = allTasks.filter(t => 
        t.status === 'done' && 
        t.completedAt && 
        new Date(t.completedAt) >= start && 
        new Date(t.completedAt) <= end
    );

    return categorizeActivity(allEvents, mappings, completedTasks);
};
