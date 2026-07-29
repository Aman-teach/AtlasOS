import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// Set default handler to show notification even when app is active
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export async function initializeNotificationCategories() {
  if (Platform.OS === 'web') return;
  await Notifications.setNotificationCategoryAsync('TASK_REMINDER', [
    {
      identifier: 'start_focus',
      buttonTitle: 'Start Focus Timer',
      options: { opensAppToForeground: true },
    },
    {
      identifier: 'mark_done',
      buttonTitle: 'Mark Done',
      options: { opensAppToForeground: false }, // Can complete in background if possible, but let's just use default
    },
  ]);
  await Notifications.setNotificationCategoryAsync('ATLAS_PROMPT', [
    {
      identifier: 'reflect_now',
      buttonTitle: 'Reflect Now',
      options: { opensAppToForeground: true },
    },
  ]);
}

export async function requestNotificationPermissions() {
  if (Platform.OS === 'web') return false;
  
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  
  return finalStatus === 'granted';
}

export async function schedulePomodoroNotification(title: string, body: string, minutes: number) {
  if (Platform.OS === 'web') return null;
  const hasPermission = await requestNotificationPermissions();
  if (!hasPermission) return null;

  return await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true, // Uses default notification sound for now
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: minutes * 60,
    },
  });
}

export async function scheduleReminderNotification(title: string, body: string, dateIsoString: string) {
  if (Platform.OS === 'web') return null;
  const hasPermission = await requestNotificationPermissions();
  if (!hasPermission) return null;

  const triggerDate = new Date(dateIsoString);
  if (triggerDate.getTime() <= Date.now()) return null;

  return await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: triggerDate,
    },
  });
}

export async function cancelNotification(notificationId: string) {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}

export async function cancelAllNotifications() {
  if (Platform.OS === 'web') return;
  await Notifications.cancelAllScheduledNotificationsAsync();
}

export async function scheduleAtlasContextualReminders(
  tasks: any[], 
  dailyDirective: any, 
  projects: any[],
  calendarEvents: any[] = []
) {
  if (Platform.OS === 'web') return;
  const hasPermission = await requestNotificationPermissions();
  if (!hasPermission) return;

  // Clear previously scheduled context reminders first to avoid spam
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const notif of scheduled) {
    if (notif.content.data?.isContextualReminder) {
      await cancelNotification(notif.identifier);
    }
  }

  const now = new Date();
  
  const getRandom = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];
  
  // 1. Morning Brief (8:00 AM next day, or today if it's before 8 AM)
  let morningDate = new Date();
  if (now.getHours() >= 8) {
    morningDate.setDate(morningDate.getDate() + 1);
  }
  morningDate.setHours(8, 0, 0, 0);

  const morningTitles = [
    "Atlas Protocol: Initiate", 
    "Your Daily Directive Awaits", 
    "Wake up. It's time to build.", 
    "System Online"
  ];
  const defaultMorningBodies = [
    "The world isn't going to change itself. Focus on what moves the needle today.",
    "Stop planning, start executing. What's the number one priority right now?",
    "You have a fresh 24 hours. Don't waste them. Let's get to work."
  ];

  let morningTitle = getRandom(morningTitles);
  let morningBody = getRandom(defaultMorningBodies);
  if (dailyDirective?.directive) {
    morningBody = `Directive: ${dailyDirective.directive}`;
  }

  await Notifications.scheduleNotificationAsync({
    content: {
      title: morningTitle,
      body: morningBody,
      sound: true,
      categoryIdentifier: 'ATLAS_PROMPT',
      data: { isContextualReminder: true, type: 'morning' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: morningDate,
    },
  });

  // 2. Evening Wrap-up (6:00 PM today, if after 6 PM, schedule for tomorrow)
  let eveningDate = new Date();
  if (now.getHours() >= 18) {
    eveningDate.setDate(eveningDate.getDate() + 1);
  }
  eveningDate.setHours(18, 0, 0, 0);

  const activeTasks = tasks.filter(t => t.status !== 'done');
  
  if (activeTasks.length > 0) {
    const nextTask = activeTasks[0];
    
    const eveningTitles = [
      "Atlas Protocol: Audit", 
      "End of Day Review", 
      "Momentum Check", 
      "Incomplete Directives"
    ];
    const eveningBodies = [
      `You left ${activeTasks.length} tasks on the table. Do you have it in you to knock out "${nextTask.title}"?`,
      `The day is ending, but your list isn't. "${nextTask.title}" is still waiting for you.`,
      `Don't let the day close out like this. Time to finish "${nextTask.title}".`,
      `Still grinding? Or did you surrender? "${nextTask.title}" is calling your name.`
    ];

    await Notifications.scheduleNotificationAsync({
      content: {
        title: getRandom(eveningTitles),
        body: getRandom(eveningBodies),
        sound: true,
        categoryIdentifier: 'TASK_REMINDER',
        data: { isContextualReminder: true, type: 'evening', taskId: nextTask.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: eveningDate,
      },
    });
  }

  // 3. Calendar/Time Block Reminder
  const todayStr = now.toISOString().split('T')[0];
  const todayEvents = calendarEvents.filter(e => e.startTime?.startsWith(todayStr) && new Date(e.startTime) > now);
  
  if (todayEvents.length > 0) {
    const nextEvent = todayEvents.sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())[0];
    const eventTime = new Date(nextEvent.startTime);
    // Schedule reminder 10 minutes before the event
    const reminderTime = new Date(eventTime.getTime() - 10 * 60 * 1000);
    
    if (reminderTime > now) {
      const calTitles = [
        "Temporal Shift Approaching", 
        "Time Block Engagement", 
        "Prepare for Focus"
      ];
      const calBodies = [
        `Zero in. "${nextEvent.title}" commences in exactly 10 minutes.`,
        `Clear your mind. The next block, "${nextEvent.title}", is imminent.`,
        `Prepare your environment. "${nextEvent.title}" is about to begin.`
      ];

      await Notifications.scheduleNotificationAsync({
        content: {
          title: getRandom(calTitles),
          body: getRandom(calBodies),
          sound: true,
          categoryIdentifier: 'ATLAS_PROMPT',
          data: { isContextualReminder: true, type: 'calendar', eventId: nextEvent.id },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: reminderTime,
        },
      });
    }
  } else {
    // Fallback to top task if no calendar events
    const todayTasks = activeTasks.filter(t => t.scheduledFor?.startsWith(todayStr));
    if (todayTasks.length > 0) {
      // Schedule a reminder 1 hour from now for the next task
      let blockDate = new Date(now.getTime() + 60 * 60 * 1000);
      const topTask = todayTasks[0];
      
      // Only schedule if blockDate is before 8 PM
      if (blockDate.getHours() < 20) {
        const focusTitles = [
          "Tactical Suggestion", 
          "Momentum Opportunity", 
          "Atlas Recommendation"
        ];
        const focusBodies = [
          `You have a window of opportunity. It's time to execute: "${topTask.title}"`,
          `Stop hesitating. Attack "${topTask.title}" right now.`,
          `Deep work is required. Let's tackle "${topTask.title}" head-on.`
        ];

        await Notifications.scheduleNotificationAsync({
          content: {
            title: getRandom(focusTitles),
            body: getRandom(focusBodies),
            sound: true,
            categoryIdentifier: 'TASK_REMINDER',
            data: { isContextualReminder: true, type: 'block', taskId: topTask.id },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: blockDate,
          },
        });
      }
    }
  }

  // 4. Exact Task Reminders (5 minutes before scheduledFor)
  const exactScheduledTasks = activeTasks.filter(t => t.scheduledFor && new Date(t.scheduledFor).getTime() > now.getTime());
  
  for (const task of exactScheduledTasks) {
    const taskTime = new Date(task.scheduledFor!);
    const reminderTime = new Date(taskTime.getTime() - 5 * 60 * 1000);
    
    // Make sure we only schedule if 5 mins prior hasn't already passed
    if (reminderTime > now) {
      const taskTitles = [
        "Task Approaching", 
        "Execute Order", 
        "Time to Deliver",
        "Atlas Precision"
      ];
      const taskBodies = [
        `You scheduled "${task.title}". It's time to execute.`,
        `"${task.title}" is up next in 5 minutes.`,
        `Stop what you're doing. "${task.title}" starts in 5 minutes.`
      ];

      await Notifications.scheduleNotificationAsync({
        content: {
          title: getRandom(taskTitles),
          body: getRandom(taskBodies),
          sound: true,
          categoryIdentifier: 'TASK_REMINDER',
          data: { isContextualReminder: true, type: 'task_exact', taskId: task.id },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: reminderTime,
        },
      });
    }
  }
}
