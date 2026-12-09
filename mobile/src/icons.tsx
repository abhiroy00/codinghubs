import { Text, type StyleProp, type TextStyle } from 'react-native'
import { colors, iconCodes, type IconName } from './theme'

export function Icon({ name, size = 24, color = colors.brand, style }: { name: IconName; size?: number; color?: string; style?: StyleProp<TextStyle> }) {
  return <Text accessible={false} importantForAccessibility="no" allowFontScaling={false}
    style={[{ fontFamily: 'MaterialSymbolsRounded', fontSize: size, lineHeight: size + 2, color, includeFontPadding: false }, style]}>
    {String.fromCodePoint(iconCodes[name])}
  </Text>
}
