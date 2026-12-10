export function demoLoginEnabled(development: boolean, flag?: string) {
  // Local previews opt in explicitly; production builds always use real LMS accounts.
  return development && flag === '1'
}

export const DEMO_LOGIN_ENABLED = demoLoginEnabled(typeof __DEV__ !== 'undefined' && __DEV__, process.env.EXPO_PUBLIC_DEMO_LOGIN)
