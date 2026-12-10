import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type RefObject } from 'react'
import { useFocusEffect } from 'expo-router'
import { AppState, Text, View } from 'react-native'
import { WebView } from 'react-native-webview'
import { ORIGIN, playerMessage, playerNavigation, playerPage } from './video-player'
import { Button, styles } from './ui'

type Props = {
  id: string; title: string; watched?: number; lastPosition?: number; startAt?: number; completed?: boolean; tracked?: boolean
  onReport?: (position: number, ended: boolean) => void; onSkip?: () => void; onTimeUpdate?: (position: number) => void
}
type Controller = { pauseAndCheckpoint: () => void; seekTo: (seconds: number) => void }
export type YouTubePlayerHandle = { seekTo: (seconds: number) => void }
const pauseScript = 'if (window.__codingHubPauseAndReport) window.__codingHubPauseAndReport(); true;'

export const YouTubePlayer = forwardRef<YouTubePlayerHandle, Props>(function YouTubePlayer(props, ref) {
  const controller = useRef<Controller | null>(null)
  const [focused, setFocused] = useState(true)
  const [foreground, setForeground] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive')
  useImperativeHandle(ref, () => ({ seekTo: seconds => controller.current?.seekTo(seconds) }), [])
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
})

function EmbeddedPlayer({ id, title, watched = 0, lastPosition, startAt, completed = false, tracked = false, onReport, onSkip, onTimeUpdate, controller }: Props & { controller: RefObject<Controller | null> }) {
  const web = useRef<WebView<object>>(null)
  const callbacks = useRef({ onReport, onSkip, onTimeUpdate })
  callbacks.current = { onReport, onSkip, onTimeUpdate }
  const latestPosition = useRef<number | undefined>(undefined)
  const lastReported = useRef<number | undefined>(undefined)
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)
  // Heartbeats update server progress without replacing a playing WebView's source.
  const [initial, setInitial] = useState(() => ({ youtube_id: id, watched_seconds: watched, last_position: lastPosition, completed }))
  const source = useMemo(() => ({ html: playerPage(initial, tracked, startAt), baseUrl: ORIGIN }), [initial, startAt, tracked])
  const pauseAndCheckpoint = useCallback(() => {
    try { web.current?.injectJavaScript(pauseScript) } catch { /* The native view may already be detached; use the host checkpoint below. */ }
    // Injection can lose the race with native unmount/suspension; the latest valid bridge position is a fallback.
    const position = latestPosition.current
    if (tracked && position !== undefined && position !== lastReported.current) {
      lastReported.current = position
      callbacks.current.onReport?.(position, false)
    }
  }, [tracked])
  const seekTo = useCallback((seconds: number) => {
    const target = Math.max(0, Math.min(86400, Math.floor(seconds)))
    try { web.current?.injectJavaScript(`if (window.__codingHubSeek) window.__codingHubSeek(${target}); true;`) }
    catch { /* The native player may be between screens. */ }
  }, [])
  useEffect(() => {
    const value = { pauseAndCheckpoint, seekTo }
    controller.current = value
    return () => { pauseAndCheckpoint(); if (controller.current === value) controller.current = null }
  }, [controller, pauseAndCheckpoint, seekTo])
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
        else if (message?.type === 'position') { latestPosition.current = message.position; callbacks.current.onTimeUpdate?.(message.position) }
        else if (message?.type === 'report') {
          latestPosition.current = message.position; lastReported.current = message.position
          callbacks.current.onTimeUpdate?.(message.position)
          callbacks.current.onReport?.(message.position, false)
        } else if (message?.type === 'ended') {
          lastReported.current = latestPosition.current
          callbacks.current.onTimeUpdate?.(latestPosition.current ?? 0)
          callbacks.current.onReport?.(0, true)
        } else if (message?.type === 'skip') callbacks.current.onSkip?.()
      }} onError={() => setFailed(true)} allowsInlineMediaPlayback allowsFullscreenVideo
        mediaPlaybackRequiresUserAction={completed || !tracked} accessibilityLabel={`Video player: ${title}`}
        onShouldStartLoadWithRequest={request => {
          const action = playerNavigation(request.url, request.isTopFrame !== false)
          return action === 'internal'
        }} />
    </View>}
    {!ready && !failed && <Text style={styles.muted}>Loading video…</Text>}
    {failed && <>
      <Text accessibilityRole="alert" style={styles.muted}>The video could not play inside the app. Check your connection and retry. Some videos restrict embedded playback.</Text>
      <Button label="Retry video" secondary onPress={() => {
        latestPosition.current = undefined; lastReported.current = undefined
        setInitial({ youtube_id: id, watched_seconds: watched, last_position: lastPosition, completed })
        setReady(false); setFailed(false); setAttempt(value => value + 1)
      }} />
      {tracked && <Text style={styles.muted}>Watch inside the app to save progress and unlock the next video.</Text>}
    </>}
  </View>
}
