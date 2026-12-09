export function demoLoginEnabled(development: boolean, flag?: string) {
  return development && flag === '1'
}

// A production bundle cannot enable demo authentication, even with this environment flag.
export const DEMO_LOGIN_ENABLED = demoLoginEnabled(typeof __DEV__ !== 'undefined' && __DEV__, process.env.EXPO_PUBLIC_DEMO_LOGIN)
