import type { SeriesVideo } from './learning'

// The page origin YouTube sees. Embeds without a web origin are refused by the player.
export const ORIGIN = 'https://codinghubs.in'

export function clock(seconds: number) {
  const s = Math.floor(seconds)
  const parts = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
  return (parts[0] ? parts : parts.slice(1)).map((n, i) => i ? String(n).padStart(2, '0') : String(n)).join(':')
}

// Runs inside the WebView. It returns the learner to the furthest watched point on a skip ahead and posts a
// report every 10 seconds of playback, on pause and at the end. The server applies the same watch rules.
export function playerPage(video: Pick<SeriesVideo, 'youtube_id' | 'watched_seconds' | 'completed'>) {
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body,#player{margin:0;width:100%;height:100%;background:#000;overflow:hidden}</style></head>
<body><div id="player"></div><script>
var furthest = ${Math.floor(video.watched_seconds)}, completed = ${video.completed}, player, watch, beat;
function post(message) { window.ReactNativeWebView.postMessage(JSON.stringify(message)); }
function stop() { clearInterval(watch); clearInterval(beat); }
// Returns the learner to the furthest watched point. Checked every second and on every state change,
// so a seek is caught even while the player is buffering or paused.
function guard() {
  var now = player.getCurrentTime();
  if (!completed && now > furthest + 3) { player.seekTo(furthest, true); post({ type: 'skip' }); return true; }
  furthest = Math.max(furthest, now);
  return false;
}
function onYouTubeIframeAPIReady() {
  player = new YT.Player('player', { host: 'https://www.youtube-nocookie.com', videoId: '${video.youtube_id}',
    width: '100%', height: '100%', playerVars: { rel: 0, playsinline: 1, modestbranding: 1, origin: '${ORIGIN}' },
    events: { onStateChange: function (event) {
      stop();
      if (guard()) return;
      if (event.data === 1) {
        watch = setInterval(guard, 1000);
        beat = setInterval(function () { post({ type: 'report', position: player.getCurrentTime() }); }, 10000);
      } else if (event.data === 2) post({ type: 'report', position: player.getCurrentTime() });
      else if (event.data === 0) post({ type: 'ended' });
    } } });
}
</script><script src="https://www.youtube.com/iframe_api"></script></body></html>`
}
