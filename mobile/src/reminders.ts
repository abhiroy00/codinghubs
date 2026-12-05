import * as Notifications from 'expo-notifications'
import Constants from 'expo-constants'
import { Platform } from 'react-native'
import { api, change } from './api'
import { forgetPushDevice, rememberPushDevice, storedPushDevice } from './push-device'

const channel = 'study-reminders'
const prefix = 'coding-hub-class-'

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false,
  }),
})

async function requestPermission() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(channel, {
      name: 'Class reminders', importance: Notifications.AndroidImportance.DEFAULT,
    })
  }
  const permission = await Notifications.getPermissionsAsync()
  if (!permission.granted && !(await Notifications.requestPermissionsAsync()).granted) {
    throw new Error('Allow notifications in device settings to set a reminder.')
  }
}

export async function enablePush() {
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID || Constants.easConfig?.projectId || Constants.expoConfig?.extra?.eas?.projectId
  if (!projectId) throw new Error('Push notifications require a configured app build.')
  await requestPermission()
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId })
  await change('/lms/v1/notifications/device/', 'POST', { token })
  try { await rememberPushDevice(token) }
  catch (error) {
    await api('/lms/v1/notifications/device/', { method: 'DELETE', body: JSON.stringify({ token }) })
    throw error
  }
}

export async function disablePush() {
  const token = await storedPushDevice()
  if (token) await api('/lms/v1/notifications/device/', { method: 'DELETE', body: JSON.stringify({ token }) })
  await forgetPushDevice()
}

export async function scheduleReminder(session: { id: number; starts_at: string }) {
  const date = new Date(Math.max(Date.now() + 1000, Date.parse(session.starts_at) - 10 * 60000))
  if (!Number.isFinite(date.getTime()) || Date.parse(session.starts_at) <= date.getTime()) {
    throw new Error('This session is about to start.')
  }
  await requestPermission()
  const identifier = prefix + session.id
  await Notifications.cancelScheduledNotificationAsync(identifier)
  await Notifications.scheduleNotificationAsync({
    identifier,
    content: { title: 'Coding Hub Learn', body: 'A class on your timetable is starting soon.', data: { screen: 'notifications' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: channel },
  })
}

export async function clearReminders() {
  const reminders = await Notifications.getAllScheduledNotificationsAsync()
  await Promise.all(reminders.filter(item => item.identifier.startsWith(prefix))
    .map(item => Notifications.cancelScheduledNotificationAsync(item.identifier)))
}
