import { useQueryClient } from '@tanstack/react-query'
import { useFocusEffect } from 'expo-router'
import { useCallback, useRef } from 'react'

/** Refresh stale shared LMS data when returning from a lesson, video or another screen. */
export function useLearningRefresh() {
  const queries = useQueryClient()
  const firstFocus = useRef(true)
  useFocusEffect(useCallback(() => {
    if (firstFocus.current) { firstFocus.current = false; return }
    void queries.refetchQueries({ stale: true, type: 'active' })
  }, [queries]))
}
