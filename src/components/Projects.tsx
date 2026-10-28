import { Link } from '@/lib/router';
import { ArrowRight, ExternalLink, Github } from 'lucide-react';
import { useReveal } from '@/hooks/useReveal';
import { projects } from '@/data/portfolio';
import { ProjectStatusBadge } from '@/components/ProjectStatusBadge';

export function Projects() {
  const ref = useReveal<HTMLDivElement>();

  return (
    <section id="projects" className="section-pad scroll-mt-20">
      <div ref={ref} className="reveal container-content">
        <div className="max-w-2xl">
          <p className="heading-eyebrow">Featured Projects</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-navy-900 dark:text-navy-50 sm:text-4xl">
            Software I'm building and contributing to.
          </h2>
          <p className="mt-4 text-navy-600 dark:text-navy-300">
            Each project links to a detailed case study with the problem, my role, technologies, and
            current status — clearly distinguishing completed work from ongoing development.
          </p>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          {projects.map((project) => (
            <Link
              key={project.slug}
              to={`/projects/${project.slug}`}
              className="card-surface card-surface-hover group flex flex-col overflow-hidden"
            >
              <div className="relative h-40 overflow-hidden border-b border-navy-100 bg-gradient-to-br from-navy-800 to-navy-950 dark:border-navy-800">
                <ProjectCover slug={project.cover} />
                <div className="absolute right-4 top-4">
                  <ProjectStatusBadge status={project.status} />
                </div>
              </div>

              <div className="flex flex-1 flex-col p-6">
                <h3 className="text-lg font-semibold text-navy-900 transition-colors group-hover:text-accent-600 dark:text-navy-50 dark:group-hover:text-accent-400">
                  {project.title}
                </h3>
                <p className="mt-1 text-sm font-medium text-accent-600 dark:text-accent-400">
                  {project.tagline}
                </p>
                <p className="mt-3 flex-1 text-sm text-navy-600 dark:text-navy-300">
                  {project.description}
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {project.technologies.slice(0, 4).map((tech) => (
                    <span
                      key={tech}
                      className="rounded-md bg-navy-100/70 px-2.5 py-1 text-xs font-medium text-navy-600 dark:bg-navy-800/70 dark:text-navy-300"
                    >
                      {tech}
                    </span>
                  ))}
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-navy-100 pt-4 dark:border-navy-800">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-600 dark:text-accent-400">
                    Read case study <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                  <div className="flex items-center gap-2">
                    {project.website && (
                      <span
                        role="img"
                        aria-label="Live website available"
                        className="text-success-500"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </span>
                    )}
                    <span className="text-navy-400 dark:text-navy-500">
                      <Github className="h-4 w-4" />
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function ProjectCover({ slug }: { slug: string }) {
  const icons: Record<string, { symbol: string; label: string }> = {
    'community-safety': { symbol: '🛡', label: 'Community safety' },
    'school-management': { symbol: '🎓', label: 'School management' },
    'career-care': { symbol: '🧭', label: 'Career care' },
    'stonez-digital': { symbol: '◆', label: 'Stonez Digital' },
  };
  const icon = icons[slug] ?? { symbol: '◇', label: 'Project' };

  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(circle at 30% 30%, rgba(59,130,246,0.4), transparent 50%), radial-gradient(circle at 70% 70%, rgba(59,130,246,0.2), transparent 50%)',
        }}
      />
      <span className="relative select-none text-5xl text-white/90" aria-hidden="true">
        {icon.symbol}
      </span>
    </div>
  );
}
