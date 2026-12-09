import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'
import { playerPage, playerResumePosition, playerMessage } from '../src/video-player.ts'

function player(video = {}, tracked = true) {
  const messages = [], seeks = [], timers = new Map()
  let events, options, position = 24, timer = 0, pauses = 0
  const windowEvents = {}, documentEvents = {}
  const target = { getCurrentTime: () => position, seekTo: value => { seeks.push(value); position = value }, pauseVideo: () => { pauses++; events?.onStateChange({ data: 2 }) } }
  const context = {
    window: { ReactNativeWebView: { postMessage: value => messages.push(JSON.parse(value)) }, addEventListener: (name, callback) => { windowEvents[name] = callback } },
    document: { hidden: false, addEventListener: (name, callback) => { documentEvents[name] = callback } },
    YT: { Player: function (_, config) { options = config; events = config.events; return target } },
    setInterval: callback => { timers.set(++timer, callback); return timer },
    clearInterval: id => timers.delete(id),
  }
  const html = playerPage({ youtube_id: 'abcdefghijk', watched_seconds: 24, completed: false, ...video }, tracked)
  vm.createContext(context)
  vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], context)
  context.onYouTubeIframeAPIReady()
  return { messages, seeks, timers, target, events, options, context, windowEvents, documentEvents, pauses: () => pauses, setPosition: value => { position = value } }
}

test('resumes an unfinished video at the server-saved position when ready', () => {
  const p = player()
  assert.equal(typeof p.events.onReady, 'function')
  p.events.onReady({ target: p.target })
  assert.deepEqual(p.seeks, [24])
})

test('reports an embed error and stops playback timers', () => {
  const p = player()
  p.events.onStateChange({ data: 1 })
  assert.equal(p.timers.size, 2)
  assert.equal(typeof p.events.onError, 'function')
  p.events.onError({ data: 101 })
  assert.equal(p.timers.size, 0)
  assert.ok(p.messages.some(m => m.type === 'error'))
})

test('keeps the sequential-watch guard and periodic progress reports', () => {
  const p = player()
  p.setPosition(90)
  p.events.onStateChange({ data: 1 })
  assert.deepEqual(p.seeks, [24])
  assert.ok(p.messages.some(m => m.type === 'skip'))
  p.events.onStateChange({ data: 1 })
  p.setPosition(25)
  for (const callback of p.timers.values()) callback()
  assert.ok(p.messages.some(m => m.type === 'report' && m.position === 25))
})

test('rejects video IDs that could inject HTML or JavaScript into the player', () => {
  assert.throws(() => playerPage({ youtube_id: "'</script><script>alert(1)</script>", watched_seconds: 0, completed: false }))
})

test('rewind resumes at last position while retaining the furthest-watch guard', () => {
  const p = player({ watched_seconds: 120, last_position: 35 })
  p.events.onReady({ target: p.target })
  assert.deepEqual(p.seeks, [35])
  p.setPosition(100)
  p.events.onStateChange({ data: 1 })
  assert.deepEqual(p.seeks, [35])
  p.setPosition(140)
  for (const callback of p.timers.values()) callback()
  assert.equal(p.seeks.at(-1), 120)
})

test('the native pause hook reports the latest position and stops background playback', () => {
  const p = player()
  p.events.onStateChange({ data: 1 })
  p.setPosition(26)
  p.context.window.__codingHubPauseAndReport()
  assert.equal(p.timers.size, 0)
  assert.equal(p.pauses(), 1)
  assert.ok(p.messages.some(message => message.type === 'report' && message.position === 26))
  assert.ok(p.messages.some(message => message.type === 'position' && message.position === 26))
  p.events.onStateChange({ data: 1 })
  assert.equal(p.timers.size, 0)
  assert.equal(p.pauses(), 2)
})

test('visibility and pagehide checkpoint without automatic background restart', () => {
  const p = player()
  p.events.onStateChange({ data: 1 })
  p.setPosition(25)
  p.context.document.hidden = true
  p.documentEvents.visibilitychange()
  assert.equal(p.timers.size, 0)
  assert.ok(p.messages.some(message => message.type === 'report' && message.position === 25))
  p.context.document.hidden = false
  p.documentEvents.visibilitychange()
  assert.equal(p.timers.size, 0)
  p.events.onStateChange({ data: 1 })
  assert.equal(p.timers.size, 2)
  p.setPosition(26)
  p.windowEvents.pagehide()
  assert.equal(p.timers.size, 0)
  assert.ok(p.messages.some(message => message.type === 'report' && message.position === 26))
})

test('completed videos require user playback and invalid resume metadata stays within earned progress', () => {
  assert.equal(player({ completed: true }).options.playerVars.autoplay, 0)
  assert.equal(player().options.playerVars.autoplay, 1)
  assert.equal(player({}, false).options.playerVars.autoplay, 0)
  assert.equal(playerResumePosition({ watched_seconds: 120, last_position: 0 }), 0)
  assert.equal(playerResumePosition({ watched_seconds: 120, last_position: 500 }), 120)
  assert.equal(playerResumePosition({ watched_seconds: 120, last_position: -1 }), 120)
  assert.equal(playerResumePosition({ watched_seconds: 120, last_position: NaN }), 120)
  assert.equal(playerMessage('{"type":"position","position":-5}'), null)
  assert.deepEqual(playerMessage('{"type":"position","position":12}'), { type: 'position', position: 12 })
})

test('untracked lesson embeds still pause on hide without recording series progress', () => {
  const p = player({}, false)
  p.events.onStateChange({ data: 1 })
  p.context.window.__codingHubPauseAndReport()
  assert.equal(p.pauses(), 1)
  assert.equal(p.messages.some(message => message.type === 'report'), false)
})
