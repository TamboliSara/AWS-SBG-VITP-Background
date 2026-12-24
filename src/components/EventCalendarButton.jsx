import { useState } from 'react'
import { createCalendarFile, getCalendarTimes } from '../utils/eventCalendar'

export default function EventCalendarButton({ event }) {
  const [downloadStarted, setDownloadStarted] = useState(false)
  const times = getCalendarTimes(event)
  if (!times) return null

  function downloadCalendar() {
    if (!window.confirm(`Download the calendar file for “${event.title}”?`)) return

    const file = new Blob([createCalendarFile(event, times)], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = `${event.id}.ics`
    document.body.appendChild(link)
    link.click()
    link.remove()
    // Give the browser time to start reading the download before releasing it.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setDownloadStarted(true)
  }

  return (
    <div>
      <button type="button" className="modal-btn-primary" onClick={downloadCalendar}>
        Add to Calendar
      </button>
      <p role="status" className="text-sm text-slate-300">
        {downloadStarted && 'Download started. Open the .ics file in your calendar to save the workshop.'}
      </p>
    </div>
  )
}
