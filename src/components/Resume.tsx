import {
  ArrowUpRight,
  Award,
  BriefcaseBusiness,
  Cloud,
  Code2,
  Database,
  FileDown,
  FileText,
  GraduationCap,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { useReveal } from '@/hooks/useReveal';
import { profile, projects, skillCategories, certifications } from '@/data/portfolio';

const skillHighlights = [
  'Go (Golang)',
  'Python',
  'TypeScript',
  'REST API concepts',
  'React / Next.js',
  'SQL & databases',
  'Git & GitHub',
  'Cloudflare / Supabase / Render',
];

export function Resume() {
  const ref = useReveal<HTMLDivElement>();

  return (
    <section id="resume" className="section-pad scroll-mt-20">
      <div ref={ref} className="reveal container-content">
        <div className="max-w-3xl">
          <p className="heading-eyebrow">Resume / CV</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-navy-900 dark:text-navy-50 sm:text-4xl">
            Building reliable software for real-world problems.
          </h2>
          <p className="mt-4 max-w-2xl leading-7 text-navy-600 dark:text-navy-300">
            I’m a software developer focused on practical web applications, backend services, APIs, and technology
            solutions for real-world problems. I work with Go, Python, TypeScript, Git/GitHub, databases,
            and cloud platforms, with hands-on project experience in application development, debugging,
            testing, authentication, and deployment.
          </p>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-6">
            <section className="card-surface p-6 sm:p-7" aria-labelledby="resume-skills">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-600/10 text-accent-600 dark:text-accent-400">
                  <Code2 className="h-5 w-5" />
                </span>
                <div>
                  <h3 id="resume-skills" className="font-semibold text-navy-900 dark:text-navy-50">
                    Technical expertise
                  </h3>
                  <p className="mt-0.5 text-sm text-navy-500 dark:text-navy-400">
                    Across {skillCategories.length} areas of software development
                  </p>
                </div>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                {skillHighlights.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-full border border-navy-200 bg-white/70 px-3 py-1.5 text-sm font-medium text-navy-700 dark:border-navy-700 dark:bg-navy-900/50 dark:text-navy-200"
                  >
                    {skill}
                  </span>
                ))}
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <SkillArea icon={Terminal} title="Tools & workflow" detail="Git, GitHub, Linux, debugging and testing" />
                <SkillArea icon={Database} title="Backend & data" detail="API integration, authentication and relational databases" />
                <SkillArea icon={Cloud} title="Cloud & deployment" detail="Cloudflare Pages, Render and Supabase" />
                <SkillArea icon={ShieldCheck} title="Security & quality" detail="Access-control checks and application validation" />
              </div>
            </section>

            <section className="card-surface p-6 sm:p-7" aria-labelledby="resume-projects">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-600/10 text-accent-600 dark:text-accent-400">
                  <BriefcaseBusiness className="h-5 w-5" />
                </span>
                <div>
                  <h3 id="resume-projects" className="font-semibold text-navy-900 dark:text-navy-50">
                    Featured project work
                  </h3>
                  <p className="mt-0.5 text-sm text-navy-500 dark:text-navy-400">
                    Selected work with project details and current status
                  </p>
                </div>
              </div>
              <div className="mt-5 divide-y divide-navy-100 dark:divide-navy-800">
                {projects.map((project) => (
                  <a
                    key={project.slug}
                    href={`/projects/${project.slug}`}
                    className="group flex items-start justify-between gap-4 py-4 first:pt-0 last:pb-0"
                  >
                    <span className="min-w-0">
                      <span className="block font-semibold text-navy-900 group-hover:text-accent-600 dark:text-navy-50 dark:group-hover:text-accent-400">
                        {project.title}
                      </span>
                      <span className="mt-1 block text-sm leading-6 text-navy-600 dark:text-navy-300">
                        {project.tagline}
                      </span>
                      <span className="mt-2 inline-flex rounded-full bg-navy-100 px-2.5 py-1 text-xs font-medium text-navy-600 dark:bg-navy-800 dark:text-navy-300">
                        {project.status === 'live'
                          ? 'Live'
                          : project.status === 'pilot-validation'
                            ? 'Pilot validation'
                            : 'In development'}
                      </span>
                    </span>
                    <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-navy-400 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent-600" />
                  </a>
                ))}
              </div>
            </section>

            <section className="card-surface p-6 sm:p-7" aria-labelledby="resume-background">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-600/10 text-accent-600 dark:text-accent-400">
                  <BriefcaseBusiness className="h-5 w-5" />
                </span>
                <div>
                  <h3 id="resume-background" className="font-semibold text-navy-900 dark:text-navy-50">
                    Experience & education
                  </h3>
                  <p className="mt-0.5 text-sm text-navy-500 dark:text-navy-400">
                    Professional work and academic background
                  </p>
                </div>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <article className="rounded-xl border border-navy-100 p-4 dark:border-navy-800">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-700 dark:text-accent-400">
                    Professional experience
                  </p>
                  <h4 className="mt-2 font-semibold text-navy-900 dark:text-navy-50">
                    Founder & Software Developer
                  </h4>
                  <p className="mt-1 text-sm text-navy-600 dark:text-navy-300">
                    Stonez Digital
                  </p>
                  <p className="mt-3 text-sm leading-6 text-navy-500 dark:text-navy-400">
                    Building software and digital solutions through an independent digital services business.
                  </p>
                </article>

                <article className="rounded-xl border border-navy-100 p-4 dark:border-navy-800">
                  <div className="flex items-center gap-2 text-accent-700 dark:text-accent-400">
                    <GraduationCap className="h-4 w-4" />
                    <p className="text-xs font-semibold uppercase tracking-[0.14em]">
                      Education
                    </p>
                  </div>
                  <h4 className="mt-2 font-semibold text-navy-900 dark:text-navy-50">
                    National Certificate in Education (NCE)
                  </h4>
                  <p className="mt-1 text-sm leading-6 text-navy-500 dark:text-navy-400">
                    Institution and completion date are not displayed.
                  </p>
                </article>
              </div>
            </section>

            <section className="card-surface p-6 sm:p-7" aria-labelledby="resume-certifications">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-600/10 text-accent-600 dark:text-accent-400">
                  <Award className="h-5 w-5" />
                </span>
                <div>
                  <h3 id="resume-certifications" className="font-semibold text-navy-900 dark:text-navy-50">
                    Certifications
                  </h3>
                  <p className="mt-0.5 text-sm text-navy-500 dark:text-navy-400">
                    AI and cybersecurity fundamentals
                  </p>
                </div>
              </div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {certifications.map((cert) => (
                  <div key={cert.title} className="rounded-xl border border-navy-100 p-4 dark:border-navy-800">
                    <p className="font-semibold text-navy-900 dark:text-navy-50">{cert.title}</p>
                    <p className="mt-1 text-sm text-navy-500 dark:text-navy-400">
                      {cert.issuer}{cert.date ? ` · ${cert.date}` : ''}
                    </p>
                    {cert.link && (
                      <a
                        href={cert.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-accent-600 hover:underline dark:text-accent-400"
                      >
                        {cert.linkLabel ?? 'Verify credential'} <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>

          <aside className="h-fit rounded-2xl border border-navy-100 bg-navy-50/70 p-6 dark:border-navy-800 dark:bg-navy-900/50 lg:sticky lg:top-24">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-navy-500 shadow-sm dark:bg-navy-800 dark:text-navy-300">
              <FileText className="h-6 w-6" />
            </span>
            <h3 className="mt-4 text-lg font-semibold text-navy-900 dark:text-navy-50">
              Download the full CV
            </h3>
            <p className="mt-2 text-sm leading-6 text-navy-600 dark:text-navy-300">
              My CV covers my professional profile, technical skills, selected projects, certifications,
              and career objective. Download the current PDF copy directly.
            </p>
            <a
              href={profile.cvPath}
              download
              className="btn-primary mt-5 w-full justify-center"
            >
              <FileDown className="h-4 w-4" /> Download CV
            </a>
            <a
              href={profile.github}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary mt-3 w-full justify-center"
            >
              Explore GitHub <ArrowUpRight className="h-4 w-4" />
            </a>
            <p className="mt-4 text-xs leading-5 text-navy-500 dark:text-navy-400">
              Currently targeting Software Engineer Intern and Backend Developer Intern opportunities.
            </p>
          </aside>
        </div>
      </div>
    </section>
  );
}

function SkillArea({
  icon: Icon,
  title,
  detail,
}: {
  icon: typeof Terminal;
  title: string;
  detail: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-navy-50/70 p-3 dark:bg-navy-900/40">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-accent-600 dark:text-accent-400" />
      <div>
        <p className="text-sm font-semibold text-navy-800 dark:text-navy-100">{title}</p>
        <p className="mt-1 text-xs leading-5 text-navy-500 dark:text-navy-400">{detail}</p>
      </div>
    </div>
  );
}
