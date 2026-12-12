import { useEffect, useRef } from 'react'
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native'
import { colors, fonts } from './theme'

export function LaunchScreen() {
  const entrance = useRef(new Animated.Value(0)).current

  useEffect(() => {
    const animation = Animated.timing(entrance, {
      toValue: 1,
      duration: 680,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    })
    animation.start()
    return () => animation.stop()
  }, [entrance])

  return <View style={styles.screen}>
    <Animated.View style={[styles.content, {
      opacity: entrance,
      transform: [
        { translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) },
        { scale: entrance.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) },
      ],
    }]}>
      <View style={styles.logoCard}>
        <Image
          source={require('../assets/images/splash-logo.jpg')}
          style={styles.logo}
          resizeMode="contain"
          accessible
          accessibilityLabel="Coding Hub logo"
        />
      </View>
      <Text style={styles.title}>Coding Hub Learn</Text>
      <View style={styles.accent} />
      <Text style={styles.tagline}>LEARN  ·  BUILD  ·  GROW</Text>
    </Animated.View>
  </View>
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.canvas,
    paddingHorizontal: 24,
  },
  content: { alignItems: 'center', gap: 18 },
  logoCard: {
    width: 272,
    height: 272,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  logo: { width: 272, height: 272 },
  title: { color: colors.brand, fontFamily: fonts.sansBold, fontSize: 23, letterSpacing: -0.5 },
  accent: { width: 34, height: 4, borderRadius: 2, backgroundColor: colors.accent, marginTop: -7 },
  tagline: { color: colors.muted, fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.5 },
})
