// Require an explicit offset so visitors in different time zones get the same instant.
const zonedTimestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})$/

export function getCalendarTimes({ calendarStart, calendarEnd, dateDay }) {
  if (dateDay === 'TBA' || !zonedTimestamp.test(calendarStart) || !zonedTimestamp.test(calendarEnd)) return null
  const start = new Date(calendarStart)
  const end = new Date(calendarEnd)
  return end > start ? { start, end } : null
}

function timestamp(date) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
}

function escapeText(text) {
  return text.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/[,;]/g, '\\$&')
}

// iCalendar physical lines allow 75 UTF-8 bytes, including continuation whitespace.
function foldLine(line) {
  const parts = []
  let bytes = 0
  for (const character of line) {
    const point = character.codePointAt(0)
    const width = point < 0x80 ? 1 : point < 0x800 ? 2 : point < 0x10000 ? 3 : 4
    if (bytes + width > 75) {
      parts.push('\r\n ')
      bytes = 1
    }
    parts.push(character)
    bytes += width
  }
  return parts.join('')
}

export function createCalendarFile(event, { start, end }) {
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//vCloudOps//Club Events//EN',
    'BEGIN:VEVENT', `UID:${escapeText(event.id)}@vcloudops`,
    `DTSTAMP:${timestamp(new Date())}`, `DTSTART:${timestamp(start)}`, `DTEND:${timestamp(end)}`,
    `SUMMARY:${escapeText(event.title)}`,
  ]
  if (event.venue) lines.push(`LOCATION:${escapeText(event.venue)}`)
  if (event.desc) lines.push(`DESCRIPTION:${escapeText(event.desc)}`)
  lines.push('END:VEVENT', 'END:VCALENDAR', '')
  return lines.map(foldLine).join('\r\n')
}
