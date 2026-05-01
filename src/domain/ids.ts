import { nanoid } from 'nanoid'

export function newId(prefix?: string): string {
  const id = nanoid(12)
  return prefix ? `${prefix}_${id}` : id
}

export const idFor = {
  entry: () => newId('e'),
  node: () => newId('n'),
  draft: () => newId('d'),
  region: () => newId('r'),
  relation: () => newId('rel'),
  proposal: () => newId('p'),
  issue: () => newId('i'),
}
