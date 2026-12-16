import { render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PLAYBACK_RATES, Player, type Video } from '../../../lms/src/VideoSeries'

describe('LMS video player', () => {
  afterEach(() => {
    delete window.YT
    delete window.onYouTubeIframeAPIReady
  })

  it('resumes from the last saved position while retaining native YouTube controls', async () => {
    const player = {
      getCurrentTime: vi.fn(() => 40),
      seekTo: vi.fn(),
      setPlaybackRate: vi.fn(),
      getAvailablePlaybackRates: vi.fn(() => [0.5, 1, 1.5, 2]),
      destroy: vi.fn(),
    }
    let playerEvents: ConstructorParameters<NonNullable<typeof window.YT>['Player']>[1]['events'] | undefined
    const construct = vi.fn(function (_element: HTMLElement, options: ConstructorParameters<NonNullable<typeof window.YT>['Player']>[1]) {
      playerEvents = options.events
      options.events.onReady({ target: player })
      return player
    })
    window.YT = { Player: construct as unknown as NonNullable<typeof window.YT>['Player'] }

    const video: Video = {
      id: 1,
      number: 1,
      title: 'Introduction',
      summary: '',
      module: null,
      duration_seconds: 300,
      watched_seconds: 80,
      last_position: 40,
      completed: false,
      unlocked: true,
      youtube_id: 'abcdefghijk',
    }
    const onReport = vi.fn().mockResolvedValue(undefined)
    const { rerender, unmount } = render(<Player video={video} onReport={onReport} />)

    await waitFor(() => expect(player.seekTo).toHaveBeenCalledWith(40, true))
    playerEvents!.onStateChange({ data: 1 })
    expect(onReport).toHaveBeenCalledWith(40, false)
    const speed = document.querySelector<HTMLSelectElement>('[aria-label="Playback speed"]')
    expect([...speed!.options].map(option => Number(option.value))).toEqual([...PLAYBACK_RATES])
    const playerVars = construct.mock.calls[0][1].playerVars
    expect(playerVars.controls).toBe(1)
    expect(playerVars.fs).toBe(1)
    expect(playerVars.disablekb).toBe(0)
    rerender(<Player video={{ ...video, watched_seconds: 45, last_position: 45 }} onReport={onReport} />)
    expect(construct).toHaveBeenCalledTimes(1)
    expect(player.destroy).not.toHaveBeenCalled()
    unmount()
  })
})
