import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useFocusEffect } from 'expo-router'
import { AppState, Linking, Text, View } from 'react-native'
import { WebView } from 'react-native-webview'
import { ORIGIN, playerMessage, playerNavigation, playerPage } from './video-player'
import { Button, styles } from './ui'

type Props = {
  id: string; title: string; watched?: number; lastPosition?: number; completed?: boolean; tracked?: boolean
  onReport?: (position: number, ended: boolean) => void; onSkip?: () => void
}
type Controller = { pauseAndCheckpoint: () => void }
const pauseScript = 'if (window.__codingHubPauseAndReport) window.__codingHubPauseAndReport(); true;'

export function YouTubePlayer(props: Props) {
  const controller = useRef<Controller | null>(null)
  const [focused, setFocused] = useState(true)
  const [foreground, setForeground] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive')
  useFocusEffect(useCallback(() => {
    setFocused(true)
    return () => { controller.current?.pauseAndCheckpoint(); setFocused(false) }
  }, []))
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => {
      if (state !== 'active') controller.current?.pauseAndCheckpoint()
      setForeground(state === 'active')
    })
    return () => { controller.current?.pauseAndCheckpoint(); listener.remove() }
  }, [])
  // Never leave a YouTube player running on a hidden or backgrounded screen.
  return focused && foreground ? <EmbeddedPlayer {...props} controller={controller} /> : null
}

function EmbeddedPlayer({ id, title, watched = 0, lastPosition, completed = false, tracked = false, onReport, onSkip, controller }: Props & { controller: RefObject<Controller | null> }) {
  const web = useRef<WebView<object>>(null)
  const callbacks = useRef({ onReport, onSkip })
  callbacks.current = { onReport, onSkip }
  const latestPosition = useRef<number | undefined>(undefined)
  const lastReported = useRef<number | undefined>(undefined)
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)
  // Heartbeats update server progress without replacing a playing WebView's source.
  const [initial, setInitial] = useState(() => ({ youtube_id: id, watched_seconds: watched, last_position: lastPosition, completed }))
  const source = useMemo(() => ({ html: playerPage(initial, tracked), baseUrl: ORIGIN }), [initial, tracked])
  const pauseAndCheckpoint = useCallback(() => {
    try { web.current?.injectJavaScript(pauseScript) } catch { /* The native view may already be detached; use the host checkpoint below. */ }
    // Injection can lose the race with native unmount/suspension; the latest valid bridge position is a fallback.
    const position = latestPosition.current
    if (tracked && position !== undefined && position !== lastReported.current) {
      lastReported.current = position
      callbacks.current.onReport?.(position, false)
    }
  }, [tracked])
  useEffect(() => {
    const value = { pauseAndCheckpoint }
    controller.current = value
    return () => { pauseAndCheckpoint(); if (controller.current === value) controller.current = null }
  }, [controller, pauseAndCheckpoint])
  useEffect(() => {
    if (ready || failed) return
    const timer = setTimeout(() => setFailed(true), 20000)
    return () => clearTimeout(timer)
  }, [attempt, ready, failed])
  return <View style={styles.field}>
    {!failed && <View style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000' }}>
      <WebView<object> ref={web} key={attempt} source={source} originWhitelist={['*']} onMessage={event => {
        const message = playerMessage(event.nativeEvent.data)
        if (message?.type === 'ready') setReady(true)
        else if (message?.type === 'error') setFailed(true)
        else if (message?.type === 'position') latestPosition.current = message.position
        else if (message?.type === 'report') {
          latestPosition.current = message.position; lastReported.current = message.position
          callbacks.current.onReport?.(message.position, false)
        } else if (message?.type === 'ended') {
          lastReported.current = latestPosition.current
          callbacks.current.onReport?.(0, true)
        } else if (message?.type === 'skip') callbacks.current.onSkip?.()
      }} onError={() => setFailed(true)} allowsInlineMediaPlayback allowsFullscreenVideo
        mediaPlaybackRequiresUserAction={completed || !tracked} accessibilityLabel={`Video player: ${title}`}
        onShouldStartLoadWithRequest={request => {
          const action = playerNavigation(request.url, request.isTopFrame !== false)
          if (action === 'external') void Linking.openURL(request.url).catch(() => setFailed(true))
          return action === 'internal'
        }} />
    </View>}
    {!ready && !failed && <Text style={styles.muted}>Loading video…</Text>}
    {failed && <>
      <Text accessibilityRole="alert" style={styles.muted}>The video player could not load. Retry or watch on YouTube.</Text>
      <Button label="Retry video" secondary onPress={() => {
        latestPosition.current = undefined; lastReported.current = undefined
        setInitial({ youtube_id: id, watched_seconds: watched, last_position: lastPosition, completed })
        setReady(false); setFailed(false); setAttempt(value => value + 1)
      }} />
      <Button label="Watch on YouTube" secondary onPress={() => void Linking.openURL(`https://www.youtube.com/watch?v=${id}`).catch(() => undefined)} />
      {tracked && <Text style={styles.muted}>Watch inside the app to save progress and unlock the next video.</Text>}
    </>}
  </View>
}
