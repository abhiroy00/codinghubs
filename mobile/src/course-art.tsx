import { Image, View } from 'react-native'

const artwork = require('../assets/images/courses/course-artwork.png')

/** The generated sheet contains five cutouts on a regular 3 × 2 grid. */
export function CourseArt({ cell, size }: { cell: number; size: number }) {
  return <View pointerEvents="none" accessible={false} accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, overflow: 'hidden' }}>
    <Image source={artwork} resizeMode="stretch" fadeDuration={0}
      style={{ position: 'absolute', width: size * 3, height: size * 2,
        left: -(cell % 3) * size, top: -Math.floor(cell / 3) * size }} />
  </View>
}
