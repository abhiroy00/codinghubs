import { useState } from 'react'
import { Text, View } from 'react-native'
import { useAuth } from './auth'
import { offlinePdfUrl } from './offline-model'
import { offlineWriteEpoch, saveOfflineResource } from './offline-store'
import { Button, styles } from './ui'

export function SaveOfflineResource({ title, url }: { title: string; url: string }) {
  const { user } = useAuth()
  const epoch = offlineWriteEpoch()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  if (!user || !offlinePdfUrl(url)) return null
  async function save() {
    if (!user || busy) return
    setBusy(true); setNotice('')
    try { await saveOfflineResource(user, title, url, epoch); setNotice('Saved in Downloads.') }
    catch (error) { setNotice(error instanceof Error ? error.message : 'Download failed. Try again.') }
    finally { setBusy(false) }
  }
  return <View style={styles.field}>
    <Button compact secondary label={busy ? 'Saving PDF…' : 'Save PDF offline'} disabled={busy} onPress={() => void save()} />
    {!!notice && <Text accessibilityLiveRegion="polite" style={styles.muted}>{notice}</Text>}
  </View>
}
