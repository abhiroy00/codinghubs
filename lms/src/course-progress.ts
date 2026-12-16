import type { Enrollment } from './StudentPortal'

export function enrollmentProgress(entry: Enrollment) {
  const video = entry.video_series
  const total = (entry.progress?.published_lessons ?? 0) + (video?.published_videos ?? 0)
  const done = (entry.progress?.completed_lessons ?? 0) + (video?.completed_videos ?? 0)
  const watchedSeconds = video?.watched_seconds ?? 0
  const totalDuration = video?.total_duration_seconds ?? 0
  const videoFraction = video && totalDuration > 0
    ? Math.min(watchedSeconds / totalDuration, 1) * video.published_videos
    : (video?.completed_videos ?? 0)
  const progressUnits = (entry.progress?.completed_lessons ?? 0) + Math.max(video?.completed_videos ?? 0, videoFraction)

  return {
    total,
    done,
    percent: total ? Math.min(100, Math.round(progressUnits / total * 100)) : 0,
    started: done > 0 || watchedSeconds > 0,
  }
}
