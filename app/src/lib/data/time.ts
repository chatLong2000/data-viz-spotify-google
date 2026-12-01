/** Utilitaires temporels : minutes locales depuis l'époque Unix, indices de jours. */

export const MINUTES_PER_DAY = 1440
export const SECONDS_PER_DAY = 86_400

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
export const WEEKDAYS = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.']

/** Minute (époque Unix) du minuit d'une date ISO « AAAA-MM-JJ ». */
export function isoDayToMinute(iso: string): number {
  const ms = Date.parse(`${iso}T00:00:00Z`)
  if (Number.isNaN(ms)) throw new Error(`Date invalide : ${iso}`)
  return ms / 60_000
}

export function dayIndex(minute: number, firstDayMinute: number): number {
  return Math.floor((minute - firstDayMinute) / MINUTES_PER_DAY)
}

/** Date UTC représentant le jour local d'indice `day`. */
export function dayToDate(day: number, firstDayMinute: number): Date {
  return new Date((firstDayMinute + day * MINUTES_PER_DAY) * 60_000)
}

/** 0 = lundi … 6 = dimanche. */
export function weekdayOfMinute(minute: number): number {
  const sundayBased = new Date(minute * 60_000).getUTCDay()
  return (sundayBased + 6) % 7
}

export function hourOfMinute(minute: number): number {
  return Math.floor(((minute % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY / 60)
}

export function formatDay(date: Date): string {
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`
}

export function formatMonthYear(date: Date): string {
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`
}

export function formatClock(secondsOfDay: number): string {
  const s = ((Math.floor(secondsOfDay) % SECONDS_PER_DAY) + SECONDS_PER_DAY) % SECONDS_PER_DAY
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function formatDuration(hours: number): string {
  if (hours >= 100) return `${Math.round(hours).toLocaleString('fr-CH')} h`
  if (hours >= 1) return `${hours.toFixed(1).replace('.', ',')} h`
  return `${Math.round(hours * 60)} min`
}
