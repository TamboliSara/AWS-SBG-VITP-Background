import { useState } from 'react'
import { GithubLogo, InstagramLogo, LinkedinLogo } from '@phosphor-icons/react'
import { handlePanelPointerMove } from './SectorHud'

const MEMBERS = [
  { id: 'aditya-katare', name: 'Aditya Katare', role: 'President', domain: 'Core leadership', github: 'https://github.com/ADITYA-K-07', linkedin: 'https://www.linkedin.com/in/aditya-katare-873a56385', instagram: 'https://www.instagram.com/being_adiiiiiii?stkn=ODI5c2NsdjVzOHdy&utm_source=qr', accent: '#4aa9db', portrait: '/team-members/roster/aditya-katare.webp' },
  { id: 'aryan-khade', name: 'Aryan Khade', role: 'Vice President', domain: 'Core leadership', github: 'https://github.com/Aryan886', linkedin: 'https://www.linkedin.com/in/aryankhade005', accent: '#4aa9db', portrait: '/team-members/roster/aryan-khade-updated.jpg' },
  { id: 'mrugesh-kulkarni', name: 'Mrugesh Kulkarni', role: 'Head', domain: 'Cloud', github: 'https://github.com/Pixel-Stock', linkedin: 'https://www.linkedin.com/in/mrugeshkulkarni/', instagram: 'https://www.instagram.com/its.mrugesh/', accent: '#57c7ff', portrait: '/team-members/roster/mrugesh-kulkarni.webp' },
  { id: 'anup-dubey', name: 'Anup Dubey', role: 'Co-Head', domain: 'Cloud', github: 'https://github.com/Anup1dubey', linkedin: 'https://www.linkedin.com/in/anup-dubey-646433328/', instagram: 'https://www.instagram.com/anup1dubey/?hl=en', accent: '#57c7ff', portrait: '/team-members/roster/anup-dubey.webp' },
  { id: 'pranav-amdekar', name: 'Pranav Amdekar', role: 'Co-Head', domain: 'Cloud', github: 'https://github.com/0xprxnav', linkedin: 'https://www.linkedin.com/in/pranav-amdekar-04b304386', accent: '#57c7ff', portrait: '/team-members/roster/pranav-amdekar.webp' },
  { id: 'ishani-bharsakade', name: 'Ishani Bharsakade', role: 'Co-Head', domain: 'Finance & Sponsorship', github: 'https://github.com/RealSpidey69', linkedin: 'https://www.linkedin.com/in/ishani-bharsakade-3a1866229/', instagram: 'https://www.instagram.com/seriously_ish/', accent: '#a98bff', portrait: '/team-members/roster/ishani-bharsakade.webp' },
  { id: 'govind-agrawal', name: 'Govind Agrawal', role: 'Co-Head', domain: 'Finance & Sponsorship', linkedin: 'https://www.linkedin.com/in/govind-agrawal-a85806384', accent: '#a98bff', portrait: '/team-members/roster/govind-agrawal.webp' },
  { id: 'krishna-gangshettiwar', name: 'Krishna Gangshettiwar', role: 'Co-Head', domain: 'Finance & Sponsorship', github: 'https://github.com/Krishna5670', linkedin: 'https://www.linkedin.com/in/krishna-gangshettiwar-198a5a385', accent: '#a98bff', portrait: '/team-members/roster/krishna-gangshettiwar.webp' },
  { id: 'satyajit-gaikwad', name: 'Satyajit Gaikwad', role: 'Head', domain: 'Web Development', github: 'https://github.com/CodeBySatyajit', linkedin: 'https://www.linkedin.com/in/satyajit-gaikwad-092381372/', instagram: 'https://www.instagram.com/itz_satyajit._07/', accent: '#6b9cff', portrait: '/team-members/roster/satyajit-gaikwad.webp' },
  { id: 'tanushka-patil', name: 'Tanushka Patil', role: 'Co-Head', domain: 'Web Development', github: 'https://github.com/Tanushka-sp2007', linkedin: 'https://www.linkedin.com/in/tanushka-sunil-patil-a87090389', accent: '#6b9cff', portrait: '/team-members/roster/tanushka-patil.webp' },
  { id: 'aryan-durgude', name: 'Aryan Durgude', role: 'Head', domain: 'Multimedia', github: 'https://github.com/NotAl2', linkedin: 'https://www.linkedin.com/in/aryan-durgude-777816385', instagram: 'https://www.instagram.com/not.al2?stkn=aG1pdHBiMGowbjJx', accent: '#36d9c4', portrait: '/team-members/roster/aryan-durgude.webp' },
  { id: 'harsh-chendwankar', name: 'Harsh Chendwankar', role: 'Co-Head', domain: 'Multimedia', github: 'https://github.com/Harsh20-06', linkedin: 'https://www.linkedin.com/in/harsh-chendwankar', instagram: 'https://www.instagram.com/harsh_chendwankar?stkn=cWd6aGRjMm5xdnAz&utm_source=qr', accent: '#36d9c4', portrait: '/team-members/roster/harsh-chendwankar.webp' },
  { id: 'vaishnavi-bhagwat', name: 'Vaishnavi Bhagwat', role: 'Co-Head', domain: 'Multimedia', github: 'https://github.com/vaishnavibhagwat', linkedin: 'https://www.linkedin.com/in/vaishnavi-bhagwat-509a5037a', instagram: 'https://www.instagram.com/v_are_aesthetic?stkn=dWtmYms5NHY4ZmFl&utm_source=qr', accent: '#36d9c4', portrait: '/team-members/roster/vaishnavi-bhagwat.webp' },
  { id: 'naisha-sahni', name: 'Naisha Sahni', role: 'Co-Head', domain: 'Multimedia', github: 'https://github.com/naishasahni', accent: '#36d9c4', portrait: '/team-members/roster/naisha-sahni.webp' },
  { id: 'sanskar-babar', name: 'Sanskar Babar', role: 'Video Editor', domain: 'Multimedia', github: 'https://github.com/sanskarbabar', linkedin: 'https://www.linkedin.com/in/sanskar-babar-1079021b9', accent: '#36d9c4', portrait: '/team-members/roster/sanskar-babar.webp' },
  { id: 'jiteesh-ghodke', name: 'Jiteesh Ghodke', role: 'Co-Head', domain: 'Competitive Programming', github: 'https://github.com/jiteeshghodke456-del', linkedin: 'https://www.linkedin.com/in/jiteesh-ghodke-642832398', instagram: 'https://instagram.com/jiteez._?stkn=MXg1aHJuaG5qN2o1Mg%3D%3D', accent: '#58d8e8', portrait: '/team-members/roster/jiteesh-ghodke.webp' },
  { id: 'jayesh-khandelwal', name: 'Jayesh Khandelwal', role: 'Co-Head', domain: 'Competitive Programming', github: 'https://github.com/itsjayeshk', linkedin: 'https://www.linkedin.com/in/jayesh-khandelwal-vit', accent: '#58d8e8', portrait: '/team-members/roster/jayesh-khandelwal.webp' },
  { id: 'manthan-devi', name: 'Manthan Devi', role: 'Co-Head', domain: 'Competitive Programming', github: 'https://github.com/coder-manthan-007', linkedin: 'https://www.linkedin.com/in/manthan-devi-8764a3386/', instagram: 'https://www.instagram.com/devimanthan/', accent: '#58d8e8', portrait: '/team-members/roster/manthan-devi.webp' },
  { id: 'vipul-bangar', name: 'Vipul Bangar', role: 'Co-Head', domain: 'Operations', github: 'https://github.com/thevipulbangar', linkedin: 'https://www.linkedin.com/in/vipul-bangar-8a4a9937b/', accent: '#f6b75d', portrait: '/team-members/roster/vipul-bangar.webp' },
  { id: 'aryaan-antarkar', name: 'Aryaan Antarkar', role: 'Co-Head', domain: 'Operations', github: 'https://github.com/aryaanantarkar-byte', linkedin: 'https://www.linkedin.com/in/aryaan-antarkar-74565b386/', instagram: 'https://www.instagram.com/vvant0394/', accent: '#f6b75d', portrait: '/team-members/roster/aryaan-antarkar.webp' },
  { id: 'sanskar-dhonde', name: 'Sanskar Dhonde', role: 'Head', domain: 'App Development', github: 'https://github.com/dhonde290-netizen', linkedin: 'https://www.linkedin.com/in/sanskardhonde/', instagram: 'https://www.instagram.com/about_sanskar/', accent: '#ff8fbd', portrait: '/team-members/roster/sanskar-dhonde.webp' },
  { id: 'arnav-agarwal', name: 'Arnav Agarwal', role: 'Co-Head', domain: 'App Development', github: 'https://github.com/Arnav-Code-hub', linkedin: 'https://www.linkedin.com/in/arnav-agarwal-727323375', accent: '#ff8fbd', portrait: '/team-members/roster/arnav-agarwal.webp' },
  { id: 'sara-tamboli', name: 'Sara Tamboli', role: 'Co-Head', domain: 'App Development', github: 'https://github.com/TamboliSara', linkedin: 'https://www.linkedin.com/in/sara-tamboli-bb0823385/', accent: '#ff8fbd', portrait: '/team-members/roster/sara-tamboli.webp' },
  { id: 'srushti-saner', name: 'Srushti Saner', role: 'Co-Head', domain: 'App Development', github: 'https://github.com/srushtisaner06-ops', linkedin: 'https://www.linkedin.com/in/srushti-saner-b7b55422a', instagram: 'https://www.instagram.com/nisarga_sru/?hl=en', accent: '#ff8fbd', portrait: '/team-members/roster/srushti-saner.webp' },
  { id: 'raghav-kumar', name: 'Raghav Kumar', role: 'Head', domain: 'AI/ML', github: 'https://github.com/Raghs3', linkedin: 'https://www.linkedin.com/in/raghav-kumar2803', instagram: 'https://www.instagram.com/_raghs3', accent: '#b3a0ff', portrait: '/team-members/roster/raghav-kumar.webp' },
  { id: 'anand-nair', name: 'Anand Nair', role: 'Co-Head', domain: 'AI/ML', github: 'https://github.com/Dazzanova', linkedin: 'https://www.linkedin.com/in/heyy-anand-here', accent: '#b3a0ff', portrait: '/team-members/roster/anand-nair.webp' },
  { id: 'varad-takale', name: 'Varad Takale', role: 'Head', domain: 'Publicity and Outreach', github: 'https://github.com/varadtakale45-sudo', linkedin: 'https://www.linkedin.com/in/varad-takale-189967378', instagram: 'https://www.instagram.com/varad.takale55?stkn=aWYxcjcyMjVpNWJx&utm_source=qr', accent: '#7ce4a5', portrait: '/team-members/roster/varad-takale.webp' },
  { id: 'shubham-jadhav', name: 'Shubham Jadhav', role: 'Head', domain: 'Publicity and Outreach', github: 'https://github.com/Shoya0002', linkedin: 'https://www.linkedin.com/in/shubham-jadhav-2615093b6', instagram: 'https://www.instagram.com/shoya_0002?stkn=a2kxdGR3NnZrczk4', accent: '#7ce4a5', portrait: '/team-members/roster/shubham-jadhav.webp' },
  { id: 'harsh-kukade', name: 'Harsh Kukade', role: 'Co-Head', domain: 'Publicity and Outreach', github: 'https://github.com/Harsh150707', linkedin: 'https://www.linkedin.com/in/harsh-kukade-83b81a385', instagram: 'https://www.instagram.com/harsh_150707?stkn=MTl3N3V3dnplZ2hmZg==', accent: '#7ce4a5', portrait: '/team-members/roster/harsh-kukade.webp' },
  { id: 'parth-birari', name: 'Parth Birari', role: 'Co-Head', domain: 'Publicity and Outreach', github: 'https://github.com/birariparth-ui', linkedin: 'https://www.linkedin.com/in/parth-birari-07344b383', instagram: 'https://www.instagram.com/birariparth?stkn=NGR3NGQ2YTR6Zmxt', accent: '#7ce4a5', portrait: '/team-members/roster/parth-birari.webp' },
  { id: 'anshul-bhandwalkar', name: 'Anshul Bhandwalkar', role: 'Head', domain: 'Cybersecurity', github: 'https://github.com/codeShul', linkedin: 'https://www.linkedin.com/in/anshulb247', instagram: 'https://www.instagram.com/anshull_247?cplk=MWpxNXA0bHcwbWx3Zg==', accent: '#ff5e5e', portrait: '/team-members/roster/anshul-bhandwalkar.webp' },
  { id: 'shruti-shinde', name: 'Shruti Shinde', role: 'Co-Head', domain: 'Cybersecurity', github: 'https://github.com/shruus2311', linkedin: 'https://www.linkedin.com/in/shruti-shinde-157a16366/', instagram: 'https://www.instagram.com/shruti.s_2311?exln=MW55czE1MzNyb2NkMA==', accent: '#ff5e5e', portrait: '/team-members/roster/shruti-shinde.webp' },
  { id: 'ronak-gohel', name: 'Ronak Gohel', role: 'Co-Head', domain: 'Cybersecurity', github: 'https://github.com/RonakGohel', linkedin: 'https://www.linkedin.com/in/ronakgoheldev/', instagram: 'https://www.instagram.com/ronakkg_?cplk=MWdobjVlZmV2b3Zp', accent: '#ff5e5e', portrait: '/team-members/roster/ronak-gohel.webp' },
]

const TEAMS = [
  { id: 'core', label: 'Core leadership', color: '#4aa9db', members: MEMBERS.filter((m) => m.domain === 'Core leadership') },
  { id: 'cloud', label: 'Cloud', color: '#57c7ff', members: MEMBERS.filter((m) => m.domain === 'Cloud') },
  { id: 'finance', label: 'Finance & Sponsorship', color: '#a98bff', members: MEMBERS.filter((m) => m.domain === 'Finance & Sponsorship') },
  { id: 'web', label: 'Web Development', color: '#6b9cff', members: MEMBERS.filter((m) => m.domain === 'Web Development') },
  { id: 'multimedia', label: 'Multimedia', color: '#36d9c4', members: MEMBERS.filter((m) => m.domain === 'Multimedia') },
  { id: 'cp', label: 'Competitive Programming', color: '#58d8e8', members: MEMBERS.filter((m) => m.domain === 'Competitive Programming') },
  { id: 'operations', label: 'Operations', color: '#f6b75d', members: MEMBERS.filter((m) => m.domain === 'Operations') },
  { id: 'app', label: 'App Development', color: '#ff8fbd', members: MEMBERS.filter((m) => m.domain === 'App Development') },
  { id: 'aiml', label: 'AI/ML', color: '#b3a0ff', members: MEMBERS.filter((m) => m.domain === 'AI/ML') },
  { id: 'publicity', label: 'Publicity and Outreach', color: '#7ce4a5', members: MEMBERS.filter((m) => m.domain === 'Publicity and Outreach') },
  { id: 'cybersecurity', label: 'Cybersecurity', color: '#ff5e5e', members: MEMBERS.filter((m) => m.domain === 'Cybersecurity') },
]

function MemberNode({ member }) {
  const [imgFailed, setImgFailed] = useState(false)

  return (
    <article
      onMouseMove={handlePanelPointerMove}
      className="console-panel rounded-2xl p-4 flex items-center gap-4"
    >
      <div
        className="w-16 h-16 rounded-2xl overflow-hidden shrink-0 border border-white/15 bg-slate-900 flex items-center justify-center"
        style={{ boxShadow: `0 0 18px ${member.accent}28` }}
      >
        {member.portrait && !imgFailed ? (
          <img
            src={member.portrait}
            alt={`${member.name} — ${member.role}`}
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-top"
          />
        ) : (
          <span className="font-display font-bold text-xl text-white">
            {member.name.charAt(0)}
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <h3 className="font-display font-bold text-base text-white truncate">
          {member.name}
        </h3>
        <p className="font-mono text-xs text-cyan-300 truncate">
          {member.role}
        </p>
        <p className="font-mono text-[11px] text-slate-400 truncate mb-2">
          {member.domain}
        </p>

        <div className="flex items-center gap-2.5 text-slate-300">
          {member.github && (
            <a
              href={member.github}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${member.name} GitHub`}
              className="hover:text-white transition-colors"
            >
              <GithubLogo weight="fill" className="w-4 h-4" />
            </a>
          )}
          {member.linkedin && (
            <a
              href={member.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${member.name} LinkedIn`}
              className="hover:text-sky-300 transition-colors"
            >
              <LinkedinLogo weight="fill" className="w-4 h-4" />
            </a>
          )}
          {member.instagram && (
            <a
              href={member.instagram}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${member.name} Instagram`}
              className="hover:text-amber-300 transition-colors"
            >
              <InstagramLogo weight="fill" className="w-4 h-4" />
            </a>
          )}
        </div>
      </div>
    </article>
  )
}

export default function TeamSection() {
  const [activeTeamId, setActiveTeamId] = useState('core')
  const activeTeam = TEAMS.find((t) => t.id === activeTeamId) || TEAMS[0]

  return (
    <section
      id="team"
      className="relative px-4 sm:px-6 md:px-8 py-24 z-10"
      aria-labelledby="team-heading"
    >
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-10">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-cyan-300 mb-3">
            SECTOR 04 / CREW
          </p>
          <h2
            id="team-heading"
            className="font-display font-bold tracking-tight text-white mb-3"
            style={{ fontSize: 'clamp(1.75rem, 4vw, 3rem)' }}
          >
            Built by students, for students
          </h2>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto">
            Core leadership and domain teams running workshops, mentoring lab sessions, and maintaining community infrastructure.
          </p>
        </div>

        {/* Domain Constellation Selector */}
        <div
          className="flex flex-wrap items-center justify-center gap-2 mb-10"
          role="tablist"
          aria-label="Club domains"
        >
          {TEAMS.map((team) => {
            const isActive = team.id === activeTeamId
            return (
              <button
                key={team.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTeamId(team.id)}
                className={`px-3.5 py-1.5 rounded-full font-mono text-xs transition-colors cursor-pointer border ${
                  isActive
                    ? 'bg-cyan-400 text-slate-950 font-bold border-cyan-300'
                    : 'bg-white/5 text-slate-300 border-white/10 hover:text-white hover:border-sky-400/35'
                }`}
              >
                {team.label}
              </button>
            )
          })}
        </div>

        {/* Constellation Links SVG + Member Cards */}
        <div className="relative">
          <div
            className="hidden md:block absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-px pointer-events-none"
            style={{
              background: `linear-gradient(90deg, transparent, ${activeTeam.color}55, transparent)`,
            }}
            aria-hidden="true"
          />

          <div className="relative grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {activeTeam.members.map((member) => (
              <MemberNode key={member.id} member={member} />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
