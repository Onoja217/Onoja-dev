import { Link, useParams } from '@/lib/router';
import {
  ArrowLeft,
  ArrowDown,
  ExternalLink,
  Github,
  GitBranch,
  ListChecks,
  Target,
  Crosshair,
  UserCog,
  Cpu,
  AlertTriangle,
  FlaskConical,
  Server,
  CircleDot,
} from 'lucide-react';
import { projects } from '@/data/portfolio';
import { ProjectStatusBadge } from '@/components/ProjectStatusBadge';
import { Contact } from '@/components/Contact';
import { NotFound } from '@/pages/NotFound';
import { usePageMetadata } from '@/hooks/usePageMetadata';

export function ProjectDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const project = projects.find((p) => p.slug === slug);
  usePageMetadata(
    project?.title ?? 'Page not found',
    project?.description ?? 'The requested project could not be found in the portfolio of Onoja Monday Ojonugba.'
  );

  if (!project) return <NotFound />;

  return (
    <article className="pt-24">
      {/* Header */}
      <header className="border-b border-navy-200/70 bg-white dark:border-navy-800/70 dark:bg-navy-900/40">
        <div className="container-content py-12 sm:py-16">
          <Link
            to="/#projects"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-500 transition-colors hover:text-accent-600 dark:text-navy-400 dark:hover:text-accent-400"
          >
            <ArrowLeft className="h-4 w-4" /> Back to projects
          </Link>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <ProjectStatusBadge status={project.status} />
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-navy-900 dark:text-navy-50 sm:text-4xl">
            {project.title}
          </h1>
          <p className="mt-2 text-lg font-medium text-accent-600 dark:text-accent-400">
            {project.tagline}
          </p>
          <p className="mt-4 max-w-2xl text-navy-600 dark:text-navy-300">
            {project.description}
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            {project.website && (
              <a
                href={project.website}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary"
              >
                <ExternalLink className="h-4 w-4" /> Live Demo
              </a>
            )}
            {project.repositoryPublic !== false && (
              <a
                href={project.repository}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary"
              >
                <Github className="h-4 w-4" /> {project.repositoryLabel ?? 'Source Code'}
              </a>
            )}
          </div>
          {project.repositoryPublic === false && (
            <p className="mt-4 text-sm text-navy-500 dark:text-navy-400">
              Source code is not publicly accessible for this project.
            </p>
          )}
        </div>
      </header>

      <div className="container-content py-14 sm:py-16">
        {/* Technologies */}
        <div className="card-surface p-6 sm:p-8">
          <div className="flex items-center gap-2.5">
            <Cpu className="h-5 w-5 text-accent-600 dark:text-accent-400" />
            <h2 className="text-lg font-semibold text-navy-900 dark:text-navy-50">Technologies</h2>
          </div>
          <ul className="mt-4 flex flex-wrap gap-2">
            {project.technologies.map((tech) => (
              <li
                key={tech}
                className="rounded-lg bg-navy-100/70 px-3 py-1.5 text-sm font-medium text-navy-700 dark:bg-navy-800/70 dark:text-navy-200"
              >
                {tech}
              </li>
            ))}
          </ul>
        </div>

        {/* Case study sections */}
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <CaseStudyBlock icon={AlertTriangle} title="Problem or need">
            <p>{project.caseStudy.problem}</p>
          </CaseStudyBlock>

          <CaseStudyBlock icon={Target} title="Objectives">
            <ul className="space-y-2">
              {project.caseStudy.objectives.map((obj) => (
                <li key={obj} className="flex items-start gap-2.5">
                  <Crosshair className="mt-0.5 h-4 w-4 shrink-0 text-accent-500" />
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </CaseStudyBlock>

          <CaseStudyBlock icon={UserCog} title="My role & contributions">
            <ul className="space-y-2">
              {project.caseStudy.role.map((r) => (
                <li key={r} className="flex items-start gap-2.5">
                  <CircleDot className="mt-1 h-3.5 w-3.5 shrink-0 text-accent-500" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </CaseStudyBlock>

          <CaseStudyBlock icon={Server} title="Architecture & implementation">
            <p>{project.caseStudy.architecture}</p>
          </CaseStudyBlock>

          {project.caseStudy.architectureFlows && project.caseStudy.architectureFlows.length > 0 ? (
            <CaseStudyBlock icon={GitBranch} title="System architecture flows">
              <div className="space-y-6">
                {project.caseStudy.architectureFlows.map((flow) => (
                  <div key={flow.title}>
                    <h3 className="mb-3 text-sm font-semibold text-navy-900 dark:text-navy-100">{flow.title}</h3>
                    <ol className="space-y-2" aria-label={flow.title}>
                      {flow.steps.map((step, index) => (
                        <li key={step}>
                          <div className="flex items-start gap-3 rounded-lg border border-navy-200 bg-navy-50/70 p-3 dark:border-navy-700 dark:bg-navy-950/50">
                            <span className="font-mono text-xs font-semibold text-accent-700 dark:text-accent-400">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                            <span className="text-sm leading-6 text-navy-700 dark:text-navy-200">{step}</span>
                          </div>
                          {index < flow.steps.length - 1 && (
                            <ArrowDown className="mx-auto my-1 h-4 w-4 text-navy-400" aria-hidden="true" />
                          )}
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            </CaseStudyBlock>
          ) : project.caseStudy.architectureSteps && project.caseStudy.architectureSteps.length > 0 ? (
            <CaseStudyBlock icon={GitBranch} title="System architecture flow">
              <ol className="space-y-2" aria-label="System architecture layers">
                {project.caseStudy.architectureSteps.map((step, index) => (
                  <li key={step}>
                    <div className="flex items-start gap-3 rounded-lg border border-navy-200 bg-navy-50/70 p-3 dark:border-navy-700 dark:bg-navy-950/50">
                      <span className="font-mono text-xs font-semibold text-accent-700 dark:text-accent-400">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="text-sm leading-6 text-navy-700 dark:text-navy-200">{step}</span>
                    </div>
                    {index < project.caseStudy.architectureSteps!.length - 1 && (
                      <ArrowDown className="mx-auto my-1 h-4 w-4 text-navy-400" aria-hidden="true" />
                    )}
                  </li>
                ))}
              </ol>
            </CaseStudyBlock>
          ) : null}

          {project.caseStudy.technicalDecisions && project.caseStudy.technicalDecisions.length > 0 && (
            <CaseStudyBlock icon={ListChecks} title="Technical decisions">
              <ul className="space-y-2">
                {project.caseStudy.technicalDecisions.map((decision) => (
                  <li key={decision} className="flex items-start gap-2.5">
                    <CircleDot className="mt-1 h-3.5 w-3.5 shrink-0 text-accent-500" />
                    <span>{decision}</span>
                  </li>
                ))}
              </ul>
            </CaseStudyBlock>
          )}

          <CaseStudyBlock icon={AlertTriangle} title="Challenges & resolutions">
            <p>{project.caseStudy.challenges}</p>
          </CaseStudyBlock>

          <CaseStudyBlock icon={FlaskConical} title="Testing, security & quality">
            <p>{project.caseStudy.testing}</p>
            {project.caseStudy.qualityEvidence && project.caseStudy.qualityEvidence.length > 0 && (
              <ul className="mt-4 space-y-2 border-t border-navy-100 pt-4 dark:border-navy-800">
                {project.caseStudy.qualityEvidence.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <ListChecks className="mt-0.5 h-4 w-4 shrink-0 text-accent-500" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
            {project.caseStudy.qualityEvidenceLinks && project.caseStudy.qualityEvidenceLinks.length > 0 && (
              <ul className="mt-3 space-y-2">
                {project.caseStudy.qualityEvidenceLinks.map((item) => (
                  <li key={item.url}>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-sm font-medium text-accent-700 underline underline-offset-4 hover:text-accent-600 dark:text-accent-400"
                    >
                      {item.label}
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </CaseStudyBlock>
        </div>

        {/* Status note */}
        <div className="card-surface mt-6 p-6 sm:p-8">
          <h2 className="text-lg font-semibold text-navy-900 dark:text-navy-50">Current status</h2>
          <p className="mt-3 text-navy-600 dark:text-navy-300">
            <span className="font-semibold">
              {project.status === 'live'
                ? 'Live and deployed.'
                : project.status === 'in-development'
                ? 'In development.'
                : 'Pilot-readiness validation.'}
            </span>{' '}
            {project.status === 'live'
              ? 'This project is publicly accessible and actively maintained.'
              : project.status === 'in-development'
              ? 'This project is under active development. No production deployment or community pilot is claimed until milestones are completed and verified.'
              : 'This project is being validated for pilot readiness. Claims about real-world usage are not made until validation is complete.'}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            {project.website && (
              <a href={project.website} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                <ExternalLink className="h-4 w-4" /> {project.website.replace('https://', '')}
              </a>
            )}
            {project.repositoryPublic !== false && (
              <a href={project.repository} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                <Github className="h-4 w-4" /> View {project.repositoryLabel ? project.repositoryLabel.toLowerCase() : 'repository'}
              </a>
            )}
          </div>
        </div>
      </div>

      <Contact />
    </article>
  );
}

type BlockProps = {
  icon: typeof Server;
  title: string;
  children: React.ReactNode;
};

function CaseStudyBlock({ icon: Icon, title, children }: BlockProps) {
  return (
    <div className="card-surface p-6 sm:p-8">
      <div className="flex items-center gap-2.5">
        <Icon className="h-5 w-5 text-accent-600 dark:text-accent-400" />
        <h2 className="text-lg font-semibold text-navy-900 dark:text-navy-50">{title}</h2>
      </div>
      <div className="mt-4 space-y-2 text-sm leading-relaxed text-navy-600 dark:text-navy-300">
        {children}
      </div>
    </div>
  );
}
