import { Github, ArrowUpRight } from 'lucide-react';
import { useReveal } from '@/hooks/useReveal';
import { profile, projects } from '@/data/portfolio';

export function GitHubActivity() {
  const ref = useReveal<HTMLDivElement>();

  const featuredRepos = projects
    .filter((project) => project.repositoryPublic !== false)
    .map((project) => ({
      title: project.title,
      description: project.tagline,
      url: project.repository,
    }));

  return (
    <section id="github" className="section-pad scroll-mt-20 bg-white dark:bg-navy-900/40">
      <div ref={ref} className="reveal container-content">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <p className="heading-eyebrow">GitHub & Development Activity</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-navy-900 dark:text-navy-50 sm:text-4xl">
              Public repositories and project roadmaps.
            </h2>
            <p className="mt-4 text-navy-600 dark:text-navy-300">
              These links lead to repositories and roadmaps that are publicly accessible. Some project
              source repositories are private and are not presented as public code. Visit my GitHub
              profile for other public work. I don't fabricate contribution counts or commit histories.
            </p>
          </div>
          <a
            href={profile.github}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary shrink-0"
          >
            <Github className="h-4 w-4" /> Visit GitHub Profile
          </a>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {featuredRepos.map((repo) => (
            <a
              key={repo.url}
              href={repo.url}
              target="_blank"
              rel="noopener noreferrer"
              className="card-surface card-surface-hover group flex items-center justify-between p-5"
            >
              <div className="flex items-start gap-3">
                <Github className="mt-0.5 h-5 w-5 shrink-0 text-navy-400 dark:text-navy-500" />
                <div>
                  <h3 className="text-sm font-semibold text-navy-900 group-hover:text-accent-600 dark:text-navy-50 dark:group-hover:text-accent-400">
                    {repo.title}
                  </h3>
                  <p className="mt-0.5 text-sm text-navy-500 dark:text-navy-400">{repo.description}</p>
                </div>
              </div>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-navy-300 transition-transform group-hover:translate-x-0.5 group-hover:text-accent-500 dark:text-navy-600" />
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
