export const NOTIFICATION_STATE_CHANGED = 'lms:notification-state-changed'

export function notifyNotificationStateChanged() {
  window.dispatchEvent(new Event(NOTIFICATION_STATE_CHANGED))
}
