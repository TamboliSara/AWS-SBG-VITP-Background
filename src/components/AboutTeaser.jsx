import { Cloud, GitBranch, UsersThree } from '@phosphor-icons/react'

const PILLARS = [
  {
    icon: Cloud,
    tag: 'Architecture',
    title: 'Cloud Systems',
    desc: 'High-availability AWS infrastructure, multi-region setups, and secure serverless microservices.',
  },
  {
    icon: GitBranch,
    tag: 'DevOps & GitOps',
    title: 'Automated Delivery',
    desc: 'Production CI/CD pipelines, containerized workloads with Docker, and automated Kubernetes orchestration.',
  },
  {
    icon: UsersThree,
    tag: 'Open Collective',
    title: 'Student Community',
    desc: 'Hands-on campus lab sprints, hackathons, and real-world production engineering mentorship.',
  },
]

export default function AboutTeaser({ world }) {
  return (
    <section className="mission">
      <div className="caption">AWS Student Builder Group × VIT Pune</div>
      {world.id === 'about' ? (
        <>
          <h2>Our mission</h2>
          <p>
            AWS SBG is a student-led engineering collective bridging the gap between university coursework and
            production engineering. From self-healing Kubernetes clusters to immutable infrastructure, we
            build systems together.
          </p>
          <p>
            Meet other students at our weekly AWS Builder Workshops. Bring a classroom idea to a campus lab
            sprint or hackathon and work through it with a mentor.
          </p>
        </>
      ) : (
        <>
          <h2>How we build</h2>
          {PILLARS.map(({ icon: Icon, tag, title, desc }) => (
            <article key={tag}>
              <Icon size={30} />
              <div>
                <h3>{title}</h3>
                <p>{desc}</p>
              </div>
            </article>
          ))}
        </>
      )}
    </section>
  )
}
