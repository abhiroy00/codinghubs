import type { SeriesVideo } from './learning'

// The page origin YouTube sees. Embeds without a web origin are refused by the player.
export const ORIGIN = 'https://codinghubs.in'

export function youtubeId(value: string): string | null {
  if (/^[A-Za-z0-9_-]{11}$/.test(value)) return value
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:') return null
    const host = url.hostname.replace(/^(www\.|m\.)/, '')
    const id = host === 'youtu.be' ? url.pathname.split('/')[1]
      : ['youtube.com', 'youtube-nocookie.com'].includes(host)
        ? url.pathname === '/watch' ? url.searchParams.get('v') : /^\/(embed|shorts|live)\//.test(url.pathname) ? url.pathname.split('/')[2] : null
        : null
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null
  } catch { return null }
}

export function playerNavigation(url: string, isTopFrame = true): 'internal' | 'external' | 'block' {
  if (url === 'about:blank') return 'internal'
  try {
    const target = new URL(url)
    if (target.protocol !== 'https:') return 'block'
    if (target.origin === ORIGIN) return 'internal'
    if (!isTopFrame) return /(^|\.)(youtube\.com|youtube-nocookie\.com|googlevideo\.com)$/.test(target.hostname) ? 'internal' : 'block'
    return 'external'
  } catch { return 'block' }
}

export function playerMessage(data: string): { type: 'report' | 'position'; position: number } | { type: 'ready' | 'ended' | 'skip' | 'error' } | null {
  try {
    const message = JSON.parse(data)
    if (!message || typeof message !== 'object') return null
    if (['report', 'position'].includes(message.type) && Number.isFinite(message.position) && message.position >= 0) return { type: message.type as 'report' | 'position', position: message.position }
    if (['ready', 'ended', 'skip', 'error'].includes(message.type)) return { type: message.type }
  } catch { /* Ignore messages that are not from the player bridge. */ }
  return null
}

export function clock(seconds: number) {
  const s = Math.floor(seconds)
  const parts = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
  return (parts[0] ? parts : parts.slice(1)).map((n, i) => i ? String(n).padStart(2, '0') : String(n)).join(':')
}

type PlayerVideo = Pick<SeriesVideo, 'youtube_id' | 'watched_seconds' | 'completed'> & { last_position?: number }

/** Resume can rewind within earned progress; it never replaces the furthest watched checkpoint. */
export function playerResumePosition(video: Pick<PlayerVideo, 'watched_seconds' | 'last_position'>) {
  const furthest = Number.isFinite(video.watched_seconds) ? Math.max(0, Math.floor(video.watched_seconds)) : 0
  return Number.isFinite(video.last_position) && video.last_position! >= 0 ? Math.min(furthest, Math.floor(video.last_position!)) : furthest
}

// The iframe checkpoints every 10 seconds/on pause; position messages keep the host's final checkpoint recent.
export function playerPage(video: PlayerVideo, tracked = true, startAt?: number) {
  if (!video.youtube_id || !/^[A-Za-z0-9_-]{11}$/.test(video.youtube_id)) throw new Error('Invalid YouTube video ID.')
  const furthest = Number.isFinite(video.watched_seconds) ? Math.max(0, Math.floor(video.watched_seconds)) : 0
  const resume = Number.isFinite(startAt) && startAt! > 0 ? Math.max(0, Math.floor(startAt!)) : playerResumePosition(video)
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body,#player{margin:0;width:100%;height:100%;background:#000;overflow:hidden}</style></head>
<body><div id="player"></div><script>
var furthest = ${furthest}, resume = ${resume}, completed = ${Boolean(video.completed)}, tracked = ${tracked}, player, watch, beat, suspended = false, lastReported;
function post(message) { window.ReactNativeWebView.postMessage(JSON.stringify(message)); }
function stop() { clearInterval(watch); clearInterval(beat); }
function position(now) { if (isFinite(now) && now >= 0) post({ type: 'position', position: now }); }
function report() {
  if (!player || typeof player.getCurrentTime !== 'function') return;
  var now = player.getCurrentTime();
  if (!isFinite(now) || now < 0) return;
  position(now);
  if (tracked && now !== lastReported) { lastReported = now; post({ type: 'report', position: now }); }
}
function guard() {
  var now = player.getCurrentTime();
  if (!isFinite(now) || now < 0) return true;
  if (tracked && !completed && now > furthest + 3) { player.seekTo(furthest, true); position(furthest); post({ type: 'skip' }); return true; }
  furthest = Math.max(furthest, now);
  position(now);
  return false;
}
window.__codingHubSeek = function (seconds) {
  if (!player || typeof player.seekTo !== 'function' || !isFinite(seconds) || seconds < 0) return;
  var duration = player.getDuration();
  var target = Math.min(Math.floor(seconds), isFinite(duration) && duration > 0 ? duration : seconds);
  player.seekTo(target, true);
  position(target);
};
window.__codingHubPauseAndReport = function () {
  suspended = true; stop();
  if (!player || typeof player.getCurrentTime !== 'function') return;
  if (!guard()) report();
  if (typeof player.pauseVideo === 'function') player.pauseVideo();
};
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', function () {
  if (document.hidden) window.__codingHubPauseAndReport(); else suspended = false;
});
if (window.addEventListener) window.addEventListener('pagehide', window.__codingHubPauseAndReport);
function onYouTubeIframeAPIReady() {
  player = new YT.Player('player', { host: 'https://www.youtube-nocookie.com', videoId: '${video.youtube_id}',
    width: '100%', height: '100%', playerVars: { autoplay: ${tracked && !video.completed ? 1 : 0}, rel: 0, playsinline: 1, origin: '${ORIGIN}' },
    events: {
      onReady: function (event) { if (resume > 0) event.target.seekTo(resume, true); if (suspended && typeof event.target.pauseVideo === 'function') event.target.pauseVideo(); position(resume); post({ type: 'ready' }); },
      onError: function () { stop(); post({ type: 'error' }); },
      onStateChange: function (event) {
        stop();
        if (suspended && event.data === 1) { if (typeof player.pauseVideo === 'function') player.pauseVideo(); return; }
        if (guard()) return;
        if (event.data === 1) {
          watch = setInterval(guard, 1000);
          if (tracked) beat = setInterval(report, 10000);
        } else if (tracked && event.data === 2) report();
        else if (tracked && event.data === 0) post({ type: 'ended' });
      }
    }
  });
}
</script><script src="https://www.youtube.com/iframe_api" onerror="post({ type: 'error' })"></script></body></html>`
}
