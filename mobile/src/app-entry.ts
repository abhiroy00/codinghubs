export function appEntryStage({ checking, failed, authenticated }: {
  checking: boolean; failed: boolean; authenticated: boolean
}) {
  if (checking || failed) return 'restoring'
  return authenticated ? 'app' : 'login'
}
