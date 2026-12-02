import { Link } from '@/lib/router';
import {
  ArrowDown,
  ArrowRight,
  Cloud,
  Database,
  FileDown,
  FolderGit2,
  Github,
  Mail,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { profile } from '@/data/portfolio';

const engineeringAreas = [
  {
    number: '01',
    title: 'Backend systems & APIs',
    detail: 'Building service logic, request handling, and integrations with Go and web technologies.',
    icon: Server,
  },
  {
    number: '02',
    title: 'Databases & data modelling',
    detail: 'Working with PostgreSQL, relational data, and application persistence.',
    icon: Database,
  },
  {
    number: '03',
    title: 'Application security',
    detail: 'Applying authentication, authorization, validation, and access-control checks.',
    icon: ShieldCheck,
  },
  {
    number: '04',
    title: 'Testing & cloud delivery',
    detail: 'Using automated checks, debugging, and cloud platforms to improve reliability.',
    icon: Cloud,
  },
];

const technologies = ['Go', 'Python', 'TypeScript', 'PostgreSQL', 'React', 'Cloud'];

export function Hero() {
  return (
    <section className="relative overflow-hidden pb-16 pt-28 sm:pb-20 sm:pt-32 lg:pb-24 lg:pt-40">
      <div className="container-content">
        <div className="grid items-start gap-14 lg:grid-cols-[minmax(0,1.08fr)_minmax(19rem,0.92fr)] lg:items-center lg:gap-16">
          <div className="max-w-2xl">
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-navy-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-navy-600 dark:border-navy-700 dark:bg-navy-900 dark:text-navy-300">
              <span className="h-2 w-2 rounded-full bg-success-500" aria-hidden="true" />
              Open to opportunities & collaborations
            </div>

            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-accent-700 dark:text-accent-400">
              {profile.name}
            </p>
            <h1 className="max-w-3xl text-4xl font-bold leading-[1.06] tracking-tight text-navy-950 dark:text-white sm:text-5xl lg:text-6xl">
              I build software that{' '}
              <span className="text-accent-700 dark:text-accent-400">
                solves real-world problems.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-lg font-semibold leading-relaxed text-navy-800 dark:text-navy-100 sm:text-xl">
              Software Engineer | Go, Python, TypeScript & Backend Systems
            </p>
            <p className="mt-4 max-w-xl text-base leading-8 text-navy-600 dark:text-navy-300 sm:text-lg">
              {profile.summary}
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/#projects" className="btn-primary">
                <FolderGit2 className="h-4 w-4" /> View projects
              </Link>
              {profile.cvPath && (
                <a href={profile.cvPath} download className="btn-secondary">
                  <FileDown className="h-4 w-4" /> Download CV
                </a>
              )}
              <Link to="/#contact" className="btn-secondary">
                <Mail className="h-4 w-4" /> Contact me
              </Link>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-2" aria-label="Core technologies">
              {technologies.map((technology) => (
                <span
                  key={technology}
                  className="rounded-md border border-navy-200 bg-white px-3 py-1.5 font-mono text-xs font-medium text-navy-600 dark:border-navy-700 dark:bg-navy-900 dark:text-navy-300"
                >
                  {technology}
                </span>
              ))}
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-navy-500 dark:text-navy-400">
              <a
                href={profile.github}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 font-medium transition-colors hover:text-accent-700 dark:hover:text-accent-400"
              >
                <Github className="h-4 w-4" /> GitHub profile <ArrowRight className="h-3.5 w-3.5" />
              </a>
              <Link
                to="/#about"
                className="inline-flex items-center gap-2 font-medium transition-colors hover:text-accent-700 dark:hover:text-accent-400"
              >
                About my work <ArrowDown className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <aside
            className="w-full rounded-2xl border border-navy-200 bg-white p-5 shadow-sm dark:border-navy-700 dark:bg-navy-900 sm:p-7"
            aria-labelledby="engineering-focus-heading"
          >
            <div className="flex items-start justify-between gap-4 border-b border-navy-200 pb-5 dark:border-navy-700">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-700 dark:text-accent-400">
                  Engineering focus
                </p>
                <h2
                  id="engineering-focus-heading"
                  className="mt-2 text-xl font-bold tracking-tight text-navy-900 dark:text-navy-50"
                >
                  Practical work. Thoughtful engineering.
                </h2>
              </div>
              <span className="rounded-lg border border-navy-200 p-2.5 text-navy-500 dark:border-navy-700 dark:text-navy-300" aria-hidden="true">
                <Server className="h-5 w-5" />
              </span>
            </div>

            <ol className="divide-y divide-navy-100 dark:divide-navy-800">
              {engineeringAreas.map((area) => {
                const Icon = area.icon;
                return (
                  <li key={area.number} className="flex gap-4 py-5 first:pt-5 last:pb-1">
                    <span className="pt-0.5 font-mono text-xs font-semibold text-accent-700 dark:text-accent-400">
                      {area.number}
                    </span>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-100 text-navy-700 dark:bg-navy-800 dark:text-navy-200">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-navy-900 dark:text-navy-100">
                        {area.title}
                      </span>
                      <span className="mt-1 block text-sm leading-6 text-navy-600 dark:text-navy-400">
                        {area.detail}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>

            <p className="mt-5 border-t border-navy-200 pt-4 text-xs leading-5 text-navy-500 dark:border-navy-700 dark:text-navy-400">
              A hands-on engineering focus, demonstrated through projects, implementation work, and continuous learning.
            </p>
          </aside>
        </div>
      </div>
    </section>
  );
}
