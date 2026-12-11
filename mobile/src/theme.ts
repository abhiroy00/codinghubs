/** Premium white learning workspace using the Coding Hub logo palette. */
export const colors = {
  brand: '#153B73', blue: '#2563EB', accent: '#F4C542', canvas: '#F7F9FC', ink: '#172033',
  muted: '#58677D', line: '#E4EAF5', surface: '#FFFFFF', error: '#B42318', deep: '#153B73',
  brandTint: '#EEF4FF', blueTint: '#EEF4FF', accentTint: '#FFF7D6',
  lilac: '#F1EEFF', pink: '#FFF0F3', sky: '#EAF6FF', subtle: '#F8FAFD',
  onPrimary: '#FFFFFF', white: '#FFFFFF', chrome: '#FFFFFF', actionEnd: '#2563EB',
}

export const fonts = {
  sans: 'Inter_400Regular', sansMedium: 'Inter_500Medium', sansSemiBold: 'Inter_600SemiBold', sansBold: 'Inter_700Bold',
  serif: 'Inter_500Medium', serifItalic: 'Inter_500Medium', serifRegular: 'Inter_400Regular', medium: 'Inter_500Medium',
}

export const iconCodes = {
  school: 0xe80c, home: 0xe88a, menu: 0xe5d2, close: 0xe5cd, chevron_right: 0xe5cc, arrow_forward: 0xe5c8, refresh: 0xe5d5,
  auto_stories: 0xe666, play_circle: 0xe1c4, person: 0xe7fd, search: 0xe8b6, notifications: 0xe7f4,
  workspace_premium: 0xe7af, credit_card: 0xe870, logout: 0xe9ba, cloud: 0xe2bd, favorite: 0xe87d,
  auto_awesome: 0xe65f, check_circle: 0xe86c, local_fire_department: 0xef55, north_east: 0xf1e1,
  bolt: 0xea0b, code: 0xe86f, download: 0xf090, schedule: 0xe8b5, tune: 0xe429, lock: 0xe897,
  memory: 0xe322, layers: 0xe53b, bookmark: 0xe866, bookmark_border: 0xe867,
} as const
export type IconName = keyof typeof iconCodes

