import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'

const channel = 'study-reminders'
const prefix = 'coding-hub-class-'

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false,
  }),
})

export async function scheduleReminder(session: { id: number; starts_at: string }) {
  const date = new Date(Math.max(Date.now() + 1000, Date.parse(session.starts_at) - 10 * 60000))
  if (!Number.isFinite(date.getTime()) || Date.parse(session.starts_at) <= date.getTime()) {
    throw new Error('This session is about to start.')
  }
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(channel, {
      name: 'Class reminders', importance: Notifications.AndroidImportance.DEFAULT,
    })
  }
  const permission = await Notifications.getPermissionsAsync()
  if (!permission.granted && !(await Notifications.requestPermissionsAsync()).granted) {
    throw new Error('Allow notifications in device settings to set a reminder.')
  }
  const identifier = prefix + session.id
  await Notifications.cancelScheduledNotificationAsync(identifier)
  await Notifications.scheduleNotificationAsync({
    identifier,
    content: { title: 'Coding Hub Learn', body: 'A class on your timetable is starting soon.' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: channel },
  })
}

export async function clearReminders() {
  const reminders = await Notifications.getAllScheduledNotificationsAsync()
  await Promise.all(reminders.filter(item => item.identifier.startsWith(prefix))
    .map(item => Notifications.cancelScheduledNotificationAsync(item.identifier)))
}
