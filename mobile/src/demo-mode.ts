export function demoLoginEnabled(_development: boolean, _flag?: string) {
  // Demo authentication is retired: the app and the website use the same LMS email/username and password.
  return false
}

export const DEMO_LOGIN_ENABLED = demoLoginEnabled(typeof __DEV__ !== 'undefined' && __DEV__, process.env.EXPO_PUBLIC_DEMO_LOGIN)
