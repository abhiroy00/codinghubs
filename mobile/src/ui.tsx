import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { errorMessage } from './api'

export const colors = { brand: '#153B73', blue: '#2563EB', accent: '#F4C542', canvas: '#F7F9FC', ink: '#172033',
  muted: '#475569', line: '#DBE3EE', surface: '#FFFFFF', error: '#B91C1C' }

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: 20, paddingBottom: 32, gap: 16, width: '100%', maxWidth: 760, alignSelf: 'center' },
  card: { padding: 16, borderRadius: 12, borderColor: colors.line, borderWidth: 1, backgroundColor: colors.surface, gap: 12 },
  title: { fontSize: 28, fontWeight: '700', color: colors.ink },
  heading: { fontSize: 18, fontWeight: '700', color: colors.ink },
  text: { fontSize: 16, lineHeight: 23, color: colors.ink },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  button: { minHeight: 48, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.brand, borderWidth: 1, borderColor: colors.brand },
  secondary: { backgroundColor: colors.surface },
  buttonLabel: { fontSize: 16, fontWeight: '600', color: colors.surface },
  secondaryLabel: { color: colors.brand },
  field: { gap: 6 },
  input: { minHeight: 48, borderWidth: 1, borderColor: '#64748B', backgroundColor: colors.surface, borderRadius: 8, padding: 12, color: colors.ink, fontSize: 16 },
  error: { color: colors.error, fontSize: 15, lineHeight: 22 },
  progress: { height: 8, borderRadius: 4, backgroundColor: colors.line, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.blue },
})

export function Screen({ children, topInset = false }: { children: ReactNode; topInset?: boolean }) {
  return <SafeAreaView style={styles.screen} edges={topInset ? ['top', 'left', 'right', 'bottom'] : ['left', 'right', 'bottom']}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">{children}</ScrollView>
  </SafeAreaView>
}

export function Button({ label, onPress, disabled, secondary }: {
  label: string; onPress: () => void; disabled?: boolean; secondary?: boolean
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, secondary && styles.secondary, (disabled || pressed) && { opacity: 0.65 }]}>
    <Text style={[styles.buttonLabel, secondary && styles.secondaryLabel]}>{label}</Text>
  </Pressable>
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return <View style={styles.field}><Text style={styles.text}>{label}</Text>
    <TextInput {...props} accessibilityLabel={label} style={[styles.input, props.multiline && { minHeight: 112, textAlignVertical: 'top' }]} />
  </View>
}

export function Status({ pending, error, retry }: { pending?: boolean; error?: unknown; retry?: () => void }) {
  if (pending) return <ActivityIndicator color={colors.brand} accessibilityLabel="Loading" />
  if (!error) return null
  return <View style={styles.card}>
    <Text accessibilityRole="alert" style={styles.error}>{errorMessage(error)}</Text>
    {retry && <Button label="Try again" onPress={retry} secondary />}
  </View>
}

export function ProgressBar({ completed, total, label }: { completed: number; total: number; label?: string }) {
  return <View accessibilityRole="progressbar" accessibilityLabel={label ?? `${completed} of ${total} lessons complete`} style={styles.progress}>
    <View style={[styles.progressFill, { width: `${total ? Math.min(100, completed / total * 100) : 0}%` }]} />
  </View>
}
