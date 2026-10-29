import { Link } from '@/lib/router';
import { ArrowRight, ExternalLink, Github } from 'lucide-react';
import { useReveal } from '@/hooks/useReveal';
import { projects } from '@/data/portfolio';
import { ProjectStatusBadge } from '@/components/ProjectStatusBadge';

const previewFrames = ['01', '02', '03', '04', '05', '06'] as const;

function ProjectGallery({ slug, title }: { slug: string; title: string }) {
  // The first frame keeps the existing stable filename; subsequent frames are refreshed by the capture workflow.
  const frames = previewFrames.map((frame, index) => ({
    frame,
    src: index === 0 ? `/project-previews/${slug}.png` : `/project-previews/${slug}-${frame}.png`,
  }));

  return (
    <div
      className="project-gallery"
      data-testid={`project-gallery-${slug}`}
      role="region"
      aria-label={`${title} screenshot gallery`}
      tabIndex={0}
    >
      <div className="project-gallery__track">
        {[...frames, ...frames].map((image, index) => (
          <figure
            key={`${image.frame}-${index}`}
            className="project-gallery__frame"
            aria-hidden={index >= frames.length ? true : undefined}
          >
            <img
              data-testid={index === 0 ? `project-preview-${slug}` : undefined}
              src={image.src}
              alt={index >= frames.length ? '' : `${title} website screenshot ${image.frame} of 06`}
              loading={index < 2 ? 'eager' : 'lazy'}
              decoding="async"
              draggable={false}
              onError={(event) => {
                event.currentTarget.closest('figure')?.setAttribute('hidden', 'true');
              }}
            />
            <figcaption>{`SCREEN ${image.frame}`}</figcaption>
          </figure>
        ))}
      </div>
      <div className="project-gallery__scrim" aria-hidden="true" />
      <span className="project-gallery__hint" aria-hidden="true">Continuous product preview <span>↗</span></span>
    </div>
  );
}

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
              Explore each product through a continuous gallery of real website screens, alongside the engineering decisions and current project status.
            </p>
          </div>
          <a href="https://github.com/Onoja217" target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-accent-700 transition-colors hover:text-accent-500 dark:text-accent-300">
            <Github className="h-4 w-4" /> More on GitHub <ArrowRight className="h-4 w-4" />
          </a>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          {projects.map((project) => (
            <article key={project.slug} className="card-surface card-surface-hover group flex flex-col overflow-hidden">
              <div className="relative overflow-hidden border-b border-navy-100 bg-gradient-to-br from-navy-800 via-navy-900 to-navy-950 dark:border-navy-800">
                <ProjectGallery slug={project.slug} title={project.title} />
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
                    {project.repositoryPublic !== false ? (
                      <a href={project.repository} target="_blank" rel="noopener noreferrer" aria-label={`Open ${project.title} ${project.repositoryLabel ? project.repositoryLabel.toLowerCase() : 'source repository'}`} className="inline-flex items-center gap-1.5 text-xs font-medium text-navy-500 hover:text-accent-600 dark:text-navy-400 dark:hover:text-accent-300">
                        <Github className="h-3.5 w-3.5" /> {project.repositoryLabel ?? 'Source'}
                      </a>
                    ) : (
                      <span className="text-xs font-medium text-navy-400 dark:text-navy-500">Source not public</span>
                    )}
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
