import { Directory, File, Paths } from 'expo-file-system'
import { offlineOwner } from './offline-model'
import type { User } from './api'

const schema = 1
const directory = () => new Directory(Paths.document, 'coding-hub-saved-courses-v1')
const owner = (user: Pick<User, 'id' | 'email' | 'phone'>) => offlineOwner(user)
const fileFor = (user: Pick<User, 'id' | 'email' | 'phone'>) => new File(directory(), `${owner(user)}.json`)

function validSlug(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 200 && /^[a-z0-9_-]+$/i.test(value)
}

export function readSavedCourses(user: Pick<User, 'id' | 'email' | 'phone'>) {
  const file = fileFor(user)
  if (!file.exists) return []
  try {
    const data = JSON.parse(file.textSync()) as { schema?: unknown; owner?: unknown; slugs?: unknown }
    if (data.schema !== schema || data.owner !== owner(user) || !Array.isArray(data.slugs) || !data.slugs.every(validSlug)) {
      throw new Error('Saved courses could not be read on this device.')
    }
    return [...new Set(data.slugs)]
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Saved courses')) throw error
    throw new Error('Saved courses could not be read on this device.')
  }
}

export function toggleSavedCourse(user: Pick<User, 'id' | 'email' | 'phone'>, slug: string) {
  if (!validSlug(slug)) throw new Error('This course cannot be saved.')
  const current = readSavedCourses(user)
  const slugs = current.includes(slug) ? current.filter(item => item !== slug) : [slug, ...current]
  const root = directory()
  root.create({ intermediates: true, idempotent: true })
  const next = new File(root, `${owner(user)}.next.json`)
  next.create({ overwrite: true })
  next.writeSync(JSON.stringify({ schema, owner: owner(user), slugs }))
  next.moveSync(fileFor(user), { overwrite: true })
  return slugs
}
