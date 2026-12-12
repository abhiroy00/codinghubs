import { useState, type ReactNode } from 'react'
import { useRouter } from 'expo-router'
import { Linking, Pressable, Text, TextInput, View } from 'react-native'
import { useEvent } from 'expo'
import { useVideoPlayer, VideoView } from 'expo-video'
import { DIAGRAMS } from '../../frontend/src/learning/diagrams'
import type { Block, LessonPart } from './learning'
import { questionGroups } from './lesson-content'
import { youtubeId } from './video-player'
import { YouTubePlayer } from './YouTubePlayer'
import { SaveOfflineResource } from './offline-resource'
import { Button, colors, fonts, styles } from './ui'

export function ResourceLink({ title, url }: { title: string; url: string }) {
  const router = useRouter()
  const [failed, setFailed] = useState(false)
  if (!/^https:\/\//i.test(url)) return null
  return <View style={styles.field}>
    <Button label={title} secondary onPress={() => {
      setFailed(false)
      try {
        const target = new URL(url)
        if (['codinghubs.in', 'www.codinghubs.in'].includes(target.hostname.toLowerCase())) {
          router.push({ pathname: '/web', params: { url: target.href } })
        } else {
          void Linking.openURL(url).catch(() => setFailed(true))
        }
      } catch {
        setFailed(true)
      }
    }} />
    <SaveOfflineResource title={title} url={url} />
    {failed && <Text accessibilityRole="alert" style={styles.error}>The resource could not be opened.</Text>}
  </View>
}

function DirectVideo({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri)
  const { status } = useEvent(player, 'statusChange', { status: player.status })
  return status === 'error'
    ? <Text accessibilityRole="alert" style={styles.error}>Video is unavailable. Continue with the transcript or resource link below.</Text>
    : <VideoView accessibilityLabel="Lesson video" style={{ width: '100%', aspectRatio: 16 / 9 }} player={player} nativeControls />
}

function LessonVideo({ block }: { block: Block }) {
  const id = youtubeId(block.body)
  return <>
    {id ? <YouTubePlayer id={id} title={block.title ?? 'Lesson video'} />
      : /^https:\/\//i.test(block.body) ? <DirectVideo uri={block.body} />
        : <Text style={styles.muted}>This video link is unavailable.</Text>}
    {block.transcript && <><Text style={styles.heading}>Transcript</Text><Text selectable style={styles.text}>{block.transcript}</Text></>}
    {block.captions_url && <ResourceLink title="Open video captions" url={block.captions_url} />}
    <ResourceLink title="Open video source" url={block.body} />
  </>
}

function CodeExample({ block }: { block: Block }) {
  const [code, setCode] = useState(block.body)
  return <>
    <TextInput accessibilityLabel={block.title ?? 'Editable code example'} multiline autoCapitalize="none" autoCorrect={false}
      value={code} onChangeText={setCode} style={[styles.input, { fontFamily: 'monospace', minHeight: 180, textAlignVertical: 'top' }]} />
    <Button label="Reset code" secondary onPress={() => setCode(block.body)} />
    <Text style={styles.muted}>Select code to copy it into your own environment. Code execution is not configured.</Text>
    {block.expected_output && <><Text style={styles.heading}>Expected output</Text><Text selectable style={[styles.text, { fontFamily: 'monospace' }]}>{block.expected_output}</Text></>}
  </>
}

function Diagram({ block }: { block: Block }) {
  const definition = DIAGRAMS.find(item => block.body.trim() === `visual:${item.id}`)
  const [step, setStep] = useState(0)
  if (!definition) return <Text selectable style={[styles.text, { fontFamily: 'monospace' }]}>{block.body}</Text>
  return <>
    <Text style={styles.heading}>{definition.title}</Text>
    <Text style={styles.muted}>{definition.subtitle}</Text>
    <Text style={styles.text}>{definition.objective}</Text>
    {definition.formula && <Text selectable style={[styles.text, { fontFamily: 'monospace' }]}>{definition.formula}</Text>}
    <View style={styles.row}>{definition.steps.map((item, index) => <Pressable key={item.label} accessibilityRole="button"
      accessibilityLabel={`Step ${index + 1}: ${item.label}`} accessibilityState={{ selected: index === step }} onPress={() => setStep(index)}
      style={[styles.tag, { minHeight: 48, minWidth: 48, alignItems: 'center', justifyContent: 'center' }, index === step && { backgroundColor: colors.blue }]}>
      <Text style={[styles.tagText, index === step && { color: colors.onPrimary }]}>{index + 1}</Text>
    </Pressable>)}</View>
    <View accessibilityLiveRegion="polite" style={styles.field}>
      <Text style={styles.heading}>{step + 1}. {definition.steps[step].label}</Text>
      <Text selectable style={styles.text}>{definition.steps[step].detail}</Text>
    </View>
    <View style={styles.row}>
      <Button label="Previous step" secondary disabled={step === 0} onPress={() => setStep(value => value - 1)} />
      <Button label="Next step" secondary disabled={step === definition.steps.length - 1} onPress={() => setStep(value => value + 1)} />
    </View>
    <Text style={styles.muted}>{definition.limitations}</Text>
    {definition.sources.map(source => <ResourceLink key={source.url} {...source} />)}
    <ResourceLink title="Open the interactive visual lab" url={`https://codinghubs.in/visual-lab/?diagram=${encodeURIComponent(definition.id)}`} />
  </>
}

function Answer({ question, answer }: { question: string; answer: string }) {
  const [open, setOpen] = useState(false)
  return <View style={styles.field}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(value => !value)}
      style={{ minHeight: 48, justifyContent: 'center' }}>
      <Text style={[styles.text, { fontFamily: fonts.sansSemiBold }]}>{open ? '−' : '+'} {question}</Text>
    </Pressable>
    {open && <Text selectable style={styles.text}>{answer}</Text>}
  </View>
}

function TextBlock({ block }: { block: Block }) {
  return <Text selectable style={styles.text}>{typeof block.body === 'string' ? block.body : 'Update the app to view this lesson content.'}</Text>
}

// A new shared LMS block type must have a native renderer before TypeScript/CI passes.
const blockRenderers = {
  text: TextBlock,
  code: CodeExample,
  diagram: Diagram,
  video: LessonVideo,
} satisfies Record<Block['type'], (props: { block: Block }) => ReactNode>

export function LessonPartContent({ content }: { content: LessonPart }) {
  return <>
    {content.blocks.map((block, index) => {
      const Renderer = blockRenderers[block.type] ?? TextBlock
      return <View key={index} style={styles.card}>
        {block.title && <Text accessibilityRole="header" style={styles.heading}>{block.title}</Text>}
        <Renderer block={block} />
      </View>
    })}
    {questionGroups(content).map(group => <View key={group.key} style={styles.card}>
      <Text accessibilityRole="header" style={styles.heading}>{group.title}</Text>
      {group.questions.map((question, index) => <Answer key={index} {...question} />)}
    </View>)}
    {!!content.self_assessment?.length && <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.heading}>Self assessment</Text>
      {content.self_assessment.map((question, index) => <Text key={index} selectable style={styles.text}>{index + 1}. {question}</Text>)}
    </View>}
  </>
}
