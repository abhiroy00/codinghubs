import assert from 'node:assert/strict'
import test from 'node:test'
import { colors } from '../src/theme.ts'

function rgb(value, backdrop = [255, 255, 255]) {
  if (value.startsWith('#')) return value.match(/[a-f0-9]{2}/gi).map(channel => parseInt(channel, 16))
  const [r, g, b, alpha] = value.match(/[\d.]+/g).map(Number)
  return [r, g, b].map((channel, index) => channel * alpha + backdrop[index] * (1 - alpha))
}

function luminance(channels) {
  const linear = channels.map(value => value / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722
}

test('light surfaces and Coding Hubs actions meet WCAG AA', () => {
  assert.equal(colors.canvas, '#F7F9FC')
  assert.equal(colors.surface, '#FFFFFF')
  assert.equal(colors.brand, '#153B73')
  assert.equal(colors.blue, '#2563EB')
  for (const [foreground, background] of [
    [colors.ink, colors.canvas], [colors.muted, colors.canvas], [colors.muted, colors.surface],
    [colors.ink, colors.surface], [colors.brand, colors.surface], [colors.blue, colors.surface],
    [colors.onPrimary, colors.blue], [colors.ink, colors.accent], [colors.error, colors.surface],
    [colors.muted, colors.chrome], [colors.blue, colors.chrome],
  ]) {
    for (const backdrop of [[255, 255, 255], [0, 0, 0]]) {
      const panel = rgb(background, backdrop)
      const values = [luminance(rgb(foreground, panel)), luminance(panel)].sort((a, b) => b - a)
      assert.ok((values[0] + 0.05) / (values[1] + 0.05) >= 4.5, `${foreground} on ${background}`)
    }
  }
})

