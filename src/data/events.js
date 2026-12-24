/*
  Original project: ASTRAL by Felipe Henrique — Felipe H Design.
  Source: https://felipehdesign.com/labs/astral/
  Portfolio: https://felipehdesign.com/
*/

export const CLUB_EVENTS = [
  {
    id: 'weekly-aws-workshops',
    title: 'Weekly AWS Builder Workshops',
    dateLabel: 'Every Sunday',
    venueOrMode: 'Online Live',
    topics: ['Lambda', 'S3', 'CloudFront', 'Bedrock'],
    isRecurringOrTba: true,
    dateIST: null,
    registrationUrl: 'https://discord.gg/yMZhKMhc2n',
    registrationLabel: 'Join on Discord',
    description:
      'Live hands-on cloud builds from scratch on AWS — serverless APIs with Lambda, S3 + CloudFront hosting, and Bedrock AI workflows.',
  },
  {
    id: 'ai-agentic-hackathon-26',
    title: '26 Roadmap: AI & Agentic AI Hackathon',
    dateLabel: 'TBA',
    venueOrMode: 'To Be Announced',
    topics: ['Agentic AI', 'RAG', 'ML on AWS'],
    isRecurringOrTba: true,
    dateIST: null,
    registrationUrl: null,
    registrationLabel: null,
    description:
      'Flagship hackathon focused on autonomous Agentic AI orchestration, Retrieval-Augmented Generation (RAG), and Machine Learning on AWS.',
  },
  {
    id: 'rag-and-roll-2026',
    title: 'RAG & Roll: Intro to AWS and CNCF',
    dateLabel: '5 Dec 2026',
    venueOrMode: 'VIT Pune',
    topics: ['AI chatbot on AWS', 'Cloud Native basics'],
    isRecurringOrTba: false,
    dateIST: '2026-12-05T23:59:59+05:30',
    calendarStart: '2026-12-05T10:00:00+05:30',
    calendarEnd: '2026-12-05T16:00:00+05:30',
    venue: 'VIT Pune',
    registrationUrl: null,
    registrationLabel: null,
    description:
      'Build an AI chatbot on AWS and explore Cloud Native Computing Foundation (CNCF) fundamentals in a practical campus session.',
  },
  {
    id: 'commit-to-git',
    title: 'Commit to Git: Git & GitHub Workshop',
    dateLabel: '12 Oct 2026',
    venueOrMode: 'New Seminar Hall, VIT Pune',
    topics: ['Repositories', 'Branching', 'Pull requests'],
    isRecurringOrTba: false,
    dateIST: '2026-10-12T23:59:59+05:30',
    calendarStart: '2026-10-12T10:00:00+05:30',
    calendarEnd: '2026-10-12T16:00:00+05:30',
    venue: 'New Seminar Hall, VIT Pune',
    registrationUrl: null,
    registrationLabel: null,
    description:
      'Hands-on Git and GitHub workshop covering repository workflows, branching strategies, and collaborative pull requests.',
  },
]

/**
 * Returns the current instant compared against IST (Asia/Kolkata) event timestamps.
 * TBA and weekly events always remain under Upcoming.
 */
export function partitionEventsByIST(events = CLUB_EVENTS, now = new Date()) {
  const istNowString = now.toLocaleString('sv-SE', { timeZone: 'Asia/Kolkata' }).replace(' ', 'T') + '+05:30'
  const istNowMs = Date.parse(istNowString)

  const upcoming = []
  const past = []

  for (const ev of events) {
    if (ev.isRecurringOrTba || !ev.dateIST) {
      upcoming.push(ev)
      continue
    }
    const evMs = Date.parse(ev.dateIST)
    if (Number.isNaN(evMs) || evMs >= istNowMs) {
      upcoming.push(ev)
    } else {
      past.push(ev)
    }
  }

  past.sort((a, b) => Date.parse(b.dateIST) - Date.parse(a.dateIST))
  return { upcoming, past }
}
