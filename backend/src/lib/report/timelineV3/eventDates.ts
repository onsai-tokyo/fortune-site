import { lichunInstant } from '../../divination/calendar.js'
import type { LifeEvent } from './eventKinds.js'

export function lifeEventMonth(event: LifeEvent) {
  if (event.month === undefined) return undefined
  return {
    start: Date.UTC(event.year, event.month - 1, 1, -9),
    end: Date.UTC(event.year, event.month, 1, -9),
  }
}

export function baziYearsForEvent(event: LifeEvent) {
  const month = lifeEventMonth(event)
  if (!month) return [event.year]
  const lichun = lichunInstant(event.year)
  if (month.end <= lichun) return [event.year - 1]
  if (month.start >= lichun) return [event.year]
  return [event.year - 1, event.year]
}
