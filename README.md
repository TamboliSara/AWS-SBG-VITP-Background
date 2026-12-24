# ☁️ AWS SBG x VIT (vCloudOps) — Official Community Portal

> **"Architect the Cloud. Deploy the Future."**  
> The official AWS Student Builder Group at VIT Pune — building hands-on cloud, DevOps, and AI systems together.

[![Website](https://img.shields.io/badge/Website-awssbgvitp.in-FF9900?style=flat-square&logo=amazonaws&logoColor=white)](https://www.awssbgvitp.in/)
[![React](https://img.shields.io/badge/React-19.2.8-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8.3.0-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4.3.3-38B2AC?style=flat-square&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![GSAP](https://img.shields.io/badge/GSAP-3.15.0-0AE448?style=flat-square&logo=greensock&logoColor=white)](https://greensock.com/)
[![Phosphor Icons](https://img.shields.io/badge/Phosphor_Icons-2.1.10-6366F1?style=flat-square)](https://phosphoricons.com/)
[![Oxlint](https://img.shields.io/badge/Oxlint-1.81.0-F59E0B?style=flat-square&logo=rust&logoColor=white)](https://oxc.rs/)
[![Repository](https://img.shields.io/badge/GitHub-AWS--SBG--VITP-181717?style=flat-square&logo=github)](https://github.com/AWS-SBG-VITP/vCloudOps)

---

## 📖 Overview

**AWS SBG x VIT (vCloudOps)** is the official student-led Cloud Computing, DevOps, and AI community portal for **Vishwakarma Institute of Technology (VIT), Pune**, live at **[awssbgvitp.in](https://www.awssbgvitp.in/)**. The platform serves as the central hub for hands-on bootcamps, workshops, hackathons, cloud labs, and live infrastructure deployments.

## Planetary experience V2

Explore six destinations in a persistent WebGL sky. Saturn introduces the engineering pillars, the Moon explains the club's mission, Mars hosts events, Earth shows the team, Jupiter opens the gallery and Neptune covers recruitment.

- Use the wheel, arrow keys, vertical swipes, header or destination dots to travel. The selected planet stays in place while you read.
- Select a planet or press Enter. Fly over Saturn’s rings to its station, enter Jupiter’s observation deck or dock at Neptune’s launch station. Earth, Mars and the Moon have surface landings. Scroll to explore, then choose Undock, Take Off or Escape to return.
- Move a pointer or drag horizontally to disperse stars. Tap empty space for a ripple. The sound control remains opt-in.
- Share an orbit such as `/#events` or link directly to a surface such as `/events`. The recruitment alias `/apply` also works.

## Local development

Use Node.js 22.12+ or 24 and npm. Run the following commands from the repository root.

```sh
npm ci
npm run dev
```

The development server defaults to port 3000. Run the production checks before opening a pull request.

```sh
npm run lint
npm run roster:check
npm run build
npm run preview
```

Deploy the generated dist directory with SPA rewrites for the surface paths. Leave build output, installed dependencies and local environment files out of Git. VITE_SITE_URL sets the deployment origin for the existing SEO pipeline.

## Implementation

React 19, React Router, Vite and Tailwind CSS provide the application and layout. OGL and GLSL render the universe and analytical spheres. GSAP coordinates changes between orbit and native scrolling. The CSS fallback retains all destinations without WebGL.

See the [integration guide](docs/SPACE_BACKGROUND.md) for paths, asset generation, quality targets and test procedures. The original visual reference is [ASTRAL by Felipe Henrique](https://felipehdesign.com/labs/astral/).

## 🤝 Contribution Guidelines

1. **Branching Strategy**:
   - `main`: Production-ready code.
   - `<feature-or-contributor-branch>`: Feature and development branches.
2. **Commit Standard**: Follow [Conventional Commits](https://www.conventionalcommits.org/):
   - `feat:` for new capabilities.
   - `fix:` for bug fixes.
   - `perf:` for performance optimizations.
   - `style:` for UI/CSS modifications.
   - `docs:` for documentation updates.
3. **Verification**: Always run `npm run lint` and verify build correctness prior to opening a pull request.

---

## 🔗 Links & Community

- **Website:** [awssbgvitp.in](https://www.awssbgvitp.in/)
- **AWS Builder Center:** [Student Builder x VIT Pune](https://builder.aws.com/connect/space/2efa3167-3e35-315f-968c-671760a05a75/student-builder-x-vit-pune)
- **Meetup:** [Join AWS SBG](https://www.meetup.com/aws-sbg-at-vishwakarma-university-pune-campus/welcome/join/)
- **GitHub:** [AWS-SBG-VITP](https://github.com/AWS-SBG-VITP)
- **LinkedIn:** [AWS SBG VIT](https://www.linkedin.com/company/awssbgvit)
- **Instagram:** [@awssbgvit](https://www.instagram.com/awssbgvit)
- **Discord:** [Community Server](https://discord.gg/yMZhKMhc2n)
- **Email:** [vcloudops@vit.edu](mailto:vcloudops@vit.edu)

---

## 📄 License

Maintained by the **AWS SBG x VIT (vCloudOps)** Community at VIT Pune.  
Built by students, for students.
