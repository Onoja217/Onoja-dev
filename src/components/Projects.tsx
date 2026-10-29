import { Link } from '@/lib/router';
import { ArrowRight, Compass, ExternalLink, Github, GraduationCap, Layers, ShieldCheck } from 'lucide-react';
import { useReveal } from '@/hooks/useReveal';
import { projects } from '@/data/portfolio';
import { ProjectStatusBadge } from '@/components/ProjectStatusBadge';

export function Projects() {
  const ref = useReveal<HTMLDivElement>();

  return (
    <section id="projects" className="section-pad scroll-mt-20">
      <div ref={ref} className="reveal container-content">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="heading-eyebrow">Selected work</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-navy-900 dark:text-navy-50 sm:text-4xl">
              Projects built around real problems.
            </h2>
            <p className="mt-4 text-navy-600 dark:text-navy-300">
              Explore the problem, implementation, engineering decisions, and current status behind each project. Work in progress is labelled clearly.
            </p>
          </div>
          <a href="https://github.com/Onoja217" target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-accent-700 transition-colors hover:text-accent-500 dark:text-accent-300">
            <Github className="h-4 w-4" /> More on GitHub <ArrowRight className="h-4 w-4" />
          </a>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          {projects.map((project) => (
            <article key={project.slug} className="card-surface card-surface-hover group flex flex-col overflow-hidden">
              <div className="relative min-h-44 overflow-hidden border-b border-navy-100 bg-gradient-to-br from-navy-800 via-navy-900 to-navy-950 dark:border-navy-800">
                <ProjectCover slug={project.cover} />
                <img
                  data-testid={`project-preview-${project.slug}`}
                  src={`/project-previews/${project.slug}.png`}
                  alt={`Screenshot preview of the ${project.title} website`}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 z-10 h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                  onError={(event) => {
                    event.currentTarget.style.display = 'none';
                    const label = event.currentTarget.parentElement?.querySelector('[data-preview-label]');
                    if (label instanceof HTMLElement) label.style.display = 'none';
                  }}
                />
                <div className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-navy-950/65 via-navy-950/5 to-navy-950/10" />
                <span data-preview-label className="absolute left-4 top-4 z-30 rounded-full border border-white/25 bg-navy-950/65 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-white backdrop-blur-sm">
                  Website preview
                </span>
                <div className="absolute right-4 top-4 z-30">
                  <ProjectStatusBadge status={project.status} />
                </div>
              </div>

              <div className="flex flex-1 flex-col p-6">
                <h3 className="text-lg font-semibold text-navy-900 transition-colors group-hover:text-accent-600 dark:text-navy-50 dark:group-hover:text-accent-400">
                  {project.title}
                </h3>
                <p className="mt-1 text-sm font-medium text-accent-600 dark:text-accent-400">{project.tagline}</p>
                <p className="mt-3 flex-1 text-sm leading-6 text-navy-600 dark:text-navy-300">{project.description}</p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {project.technologies.slice(0, 4).map((tech) => (
                    <span key={tech} className="rounded-md bg-navy-100/70 px-2.5 py-1 text-xs font-medium text-navy-600 dark:bg-navy-800/70 dark:text-navy-300">
                      {tech}
                    </span>
                  ))}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-navy-100 pt-4 dark:border-navy-800">
                  <Link to={`/projects/${project.slug}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-700 transition-colors hover:text-accent-500 dark:text-accent-300">
                    Read case study <ArrowRight className="h-4 w-4" />
                  </Link>
                  <div className="flex items-center gap-3">
                    {project.website && (
                      <a href={project.website} target="_blank" rel="noopener noreferrer" aria-label={`Open ${project.title} website`} className="inline-flex items-center gap-1.5 text-xs font-medium text-navy-500 hover:text-accent-600 dark:text-navy-400 dark:hover:text-accent-300">
                        <ExternalLink className="h-3.5 w-3.5" /> Live site
                      </a>
                    )}
                    <a href={project.repository} target="_blank" rel="noopener noreferrer" aria-label={`Open ${project.title} source repository`} className="inline-flex items-center gap-1.5 text-xs font-medium text-navy-500 hover:text-accent-600 dark:text-navy-400 dark:hover:text-accent-300">
                      <Github className="h-3.5 w-3.5" /> Source
                    </a>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function ProjectCover({ slug }: { slug: string }) {
  const covers = {
    'community-safety': { Icon: ShieldCheck, label: 'Community safety', code: '01', tone: 'from-emerald-400/20 to-cyan-400/5' },
    'school-management': { Icon: GraduationCap, label: 'Education systems', code: '02', tone: 'from-sky-400/20 to-indigo-400/5' },
    'career-care': { Icon: Compass, label: 'Career development', code: '03', tone: 'from-amber-400/20 to-orange-400/5' },
    'stonez-digital': { Icon: Layers, label: 'Digital products', code: '04', tone: 'from-violet-400/20 to-blue-400/5' },
  };
  const cover = covers[slug as keyof typeof covers] ?? { Icon: Layers, label: 'Software project', code: '—', tone: 'from-blue-400/20 to-cyan-400/5' };
  const Icon = cover.Icon;

  return (
    <div className={`absolute inset-0 flex items-center justify-between bg-gradient-to-br ${cover.tone} px-7 sm:px-9`}>
      <div>
        <p className="font-mono text-xs font-semibold tracking-[0.18em] text-sky-200/70">PROJECT / {cover.code}</p>
        <p className="mt-3 text-lg font-semibold text-white">{cover.label}</p>
        <div className="mt-4 flex gap-1.5" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-sky-300/70" />
          <span className="h-1 w-5 rounded-full bg-white/25" />
          <span className="h-1 w-3 rounded-full bg-white/15" />
        </div>
      </div>
      <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl border border-white/15 bg-white/5 text-sky-100 shadow-lg backdrop-blur-sm sm:h-24 sm:w-24">
        <Icon className="h-10 w-10 sm:h-12 sm:w-12" strokeWidth={1.4} aria-hidden="true" />
      </div>
    </div>
  );
}
