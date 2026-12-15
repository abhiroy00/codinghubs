import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { discussionDetail, discussionMessages, postDiscussionMessage, voteDiscussionMessage, type DiscussionMessage } from '../../../src/learning'
import { Button, Field, Screen, Status, colors, fonts, styles } from '../../../src/ui'

const dateTimeFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' })

function Message({ message, onVote }: { message: DiscussionMessage; onVote: (message: DiscussionMessage) => void }) {
  return <View style={[styles.listRow, message.is_pinned && { borderTopColor: colors.blue, borderTopWidth: 2 }]}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
      <Text style={[styles.text, { fontFamily: fonts.sansSemiBold }]}>{message.author_name || (message.author_role === 'educator' ? 'Educator' : 'Learner')}</Text>
      {message.is_pinned && <Text style={[styles.tagText, { color: colors.blue }]}>Pinned answer</Text>}
    </View>
    <Text style={styles.muted}>{dateTimeFormat.format(new Date(message.created_at))}</Text>
    <Text selectable style={styles.text}>{message.body}</Text>
    {message.can_vote && <Pressable accessibilityRole="button" onPress={() => onVote(message)}>
      <Text style={styles.linkText}>{message.helpful_by_me ? 'Helpful ✓' : 'Helpful'} · {message.helpful_count}</Text>
    </Pressable>}
  </View>
}

export default function DiscussionThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const queries = useQueryClient()
  const [followUp, setFollowUp] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const doubt = useQuery({ queryKey: ['discussion', id], queryFn: () => discussionDetail(id) })
  const messages = useQuery({ queryKey: ['discussion-messages', id], queryFn: () => discussionMessages(id) })

  async function reply() {
    if (busy || followUp.trim().length < 3) return
    setBusy(true)
    setNotice('')
    try {
      await postDiscussionMessage(id, followUp.trim())
      setFollowUp('')
      await Promise.all([queries.invalidateQueries({ queryKey: ['discussion-messages', id] }), queries.invalidateQueries({ queryKey: ['discussion', id] })])
    } catch {
      setNotice('The reply could not be sent. Check your connection and retry.')
    } finally { setBusy(false) }
  }

  async function vote(message: DiscussionMessage) {
    try {
      const updated = await voteDiscussionMessage(message.id, message.helpful_by_me)
      queries.setQueryData(['discussion-messages', id], (current: typeof messages.data) => current && {
        ...current, results: current.results.map(row => row.id === message.id ? updated : row),
      })
    } catch {
      setNotice('The vote could not be saved. Check your connection and retry.')
    }
  }

  return <Screen>
    <Status pending={doubt.isPending} error={doubt.error} retry={() => void doubt.refetch()} />
    {doubt.data && <>
      <Text style={styles.muted}>{doubt.data.course?.title || (doubt.data.concept ? doubt.data.title : 'Community discussion')}</Text>
      <Text accessibilityRole="header" style={styles.title}>{doubt.data.question_title || doubt.data.title}</Text>
      <Text style={styles.muted}>{doubt.data.visibility === 'private' ? 'Private · visible only to you and assigned educators' : 'Visible to signed-in learners'}</Text>

      <Status pending={messages.isPending} error={messages.error} retry={() => void messages.refetch()} />
      {!!notice && <Text accessibilityRole="alert" style={styles.error}>{notice}</Text>}
      <View style={styles.card}>
        {messages.data?.results.map(message => <Message key={message.id} message={message} onVote={() => void vote(message)} />)}
      </View>

      {doubt.data.can_reply && <View style={styles.card}>
        <Field label="Reply to this discussion" multiline maxLength={4000} value={followUp} onChangeText={setFollowUp} />
        <Button label={busy ? 'Posting…' : 'Post reply'} disabled={busy || followUp.trim().length < 3} onPress={() => void reply()} />
      </View>}

      {!!doubt.data.replies?.length && <View style={styles.card}>
        <Text style={styles.heading} accessibilityRole="header">Answer revision history</Text>
        {doubt.data.replies.map(revision => <View key={revision.version} style={styles.listRow}>
          <Text style={[styles.text, { fontFamily: fonts.sansSemiBold }]}>Revision {revision.version} · {revision.reviewer || 'Educator'}</Text>
          <Text style={styles.muted}>{dateTimeFormat.format(new Date(revision.created_at))}</Text>
          <Text style={styles.text}>{revision.answer}</Text>
        </View>)}
      </View>}
    </>}
  </Screen>
}
