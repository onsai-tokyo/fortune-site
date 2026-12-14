import { resolveCapital } from '../../japanBirthplace.js'

export const SPOUSE_BIRTH_CONTEXT_VERSION = 'japan-prefecture-or-nagoya:1'

export function resolveSpouseTimeZone(input: { birthTimeZone?: string; birthplace?: string }): string | undefined {
  // An explicit unsupported value must reach the calculation gate, not fall back to Japan.
  if (input.birthTimeZone !== undefined) return typeof input.birthTimeZone === 'string' ? input.birthTimeZone : undefined
  return resolveCapital(input.birthplace) ? 'Asia/Tokyo' : undefined
}
