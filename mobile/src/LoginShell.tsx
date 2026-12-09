import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { BrandMark } from './reference-components'
import { colors, fonts } from './ui'

export function LoginShell({ children, demo = false, register = false }: { children: ReactNode; demo?: boolean; register?: boolean }) {
  return <SafeAreaView style={s.screen}>
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={s.container}>
          <View style={s.brand}><BrandMark /></View>
          <View style={s.panel}>
            <View style={s.heading}>
              <Text accessibilityRole="header" style={s.title}>{demo ? 'Sign in' : register ? 'Create account' : 'Sign in'}</Text>
              <Text style={s.copy}>{demo ? 'Demo account' : register ? 'Start learning with Coding Hubs.' : 'Continue to your learning.'}</Text>
            </View>
            {children}
          </View>
          <Text style={s.footer}>codinghubs.in</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24, paddingVertical: 32 },
  container: { width: '100%', maxWidth: 420, alignSelf: 'center', gap: 28 },
  brand: { alignItems: 'center' },
  panel: { backgroundColor: colors.surface, padding: 24, gap: 20, borderRadius: 18,
    shadowColor: colors.brand, shadowOpacity: 0.08, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 4 },
  heading: { gap: 6, paddingBottom: 4 },
  title: { color: colors.ink, fontFamily: fonts.sansSemiBold, fontSize: 25, lineHeight: 32, letterSpacing: -.5 },
  copy: { color: colors.muted, fontFamily: fonts.sans, fontSize: 13, lineHeight: 21 },
  footer: { color: colors.muted, fontFamily: fonts.sans, fontSize: 11, textAlign: 'center' },
})
