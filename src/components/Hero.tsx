import { Link } from '@/lib/router';
import { ArrowDown, ArrowRight, FileDown, FolderGit2, Github, Mail, ShieldCheck, Terminal } from 'lucide-react';
import { profile } from '@/data/portfolio';

const focusAreas = ['Backend systems', 'APIs & integrations', 'Cloud applications', 'Security-conscious testing'];

export function Hero() {
  return (
    <section className="relative overflow-hidden pb-16 pt-28 sm:pb-20 sm:pt-32 lg:pb-24 lg:pt-40">
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="absolute -right-24 top-8 h-80 w-80 rounded-full bg-accent-500/10 blur-[100px] dark:bg-accent-500/15" />
        <div className="absolute -left-32 top-40 h-72 w-72 rounded-full bg-sky-400/10 blur-[100px]" />
        <div
          className="absolute inset-0 opacity-[0.035] dark:opacity-[0.055]"
          style={{
            backgroundImage: 'linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)',
            backgroundSize: '48px 48px',
            maskImage: 'radial-gradient(ellipse 80% 70% at 55% 40%, black 20%, transparent 100%)',
            WebkitMaskImage: 'radial-gradient(ellipse 80% 70% at 55% 40%, black 20%, transparent 100%)',
          }}
        />
      </div>

      <div className="container-content">
        <div className="grid items-center gap-12 lg:grid-cols-[1.08fr_0.92fr] lg:gap-16">
          <div className="max-w-2xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-navy-200/80 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-navy-600 shadow-sm backdrop-blur dark:border-navy-700/70 dark:bg-navy-900/75 dark:text-navy-300">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success-500/60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-success-500" />
              </span>
              Open to opportunities & collaborations
            </div>

            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-accent-600 dark:text-accent-400">
              {profile.name} <span className="mx-1 text-navy-300 dark:text-navy-600">/</span> Software Engineer
            </p>
            <h1 className="max-w-3xl text-4xl font-extrabold leading-[1.04] tracking-tight text-navy-950 dark:text-white sm:text-5xl lg:text-7xl">
              I build software that <span className="bg-gradient-to-r from-accent-600 via-sky-500 to-accent-400 bg-clip-text text-transparent">solves real-world problems.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg font-semibold leading-relaxed text-navy-800 dark:text-navy-100 sm:text-xl">
              Backend systems, APIs, and cloud applications built with purpose.
            </p>
            <p className="mt-4 max-w-xl text-base leading-8 text-navy-600 dark:text-navy-300 sm:text-lg">
              {profile.summary}
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/#projects" className="btn-primary">
                <FolderGit2 className="h-4 w-4" /> Explore my work
              </Link>
              <Link to="/#contact" className="btn-secondary">
                <Mail className="h-4 w-4" /> Contact me
              </Link>
              {profile.cvPath && (
                <a href={profile.cvPath} download className="btn-secondary">
                  <FileDown className="h-4 w-4" /> Download CV
                </a>
              )}
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-2" aria-label="Core technologies">
              {['Go', 'Python', 'TypeScript', 'APIs', 'Cloud'].map((technology) => (
                <span key={technology} className="rounded-full border border-navy-200/80 bg-white/70 px-3 py-1.5 font-mono text-xs font-medium text-navy-600 backdrop-blur dark:border-navy-700/80 dark:bg-navy-900/70 dark:text-navy-300">
                  {technology}
                </span>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-navy-500 dark:text-navy-400">
              <a href={profile.github} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 font-medium transition-colors hover:text-accent-600 dark:hover:text-accent-400">
                <Github className="h-4 w-4" /> GitHub profile <ArrowRight className="h-3.5 w-3.5" />
              </a>
              <Link to="/#about" className="inline-flex items-center gap-2 font-medium transition-colors hover:text-accent-600 dark:hover:text-accent-400">
                Learn about me <ArrowDown className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-xl lg:ml-auto">
            <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-br from-accent-500/15 via-transparent to-sky-400/10 blur-xl" aria-hidden="true" />
            <div className="relative overflow-hidden rounded-3xl border border-navy-200/80 bg-white/90 shadow-2xl shadow-navy-900/10 backdrop-blur dark:border-navy-700/80 dark:bg-navy-900/90 dark:shadow-black/20">
              <div className="flex items-center justify-between border-b border-navy-200/70 px-5 py-4 dark:border-navy-700/70">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-error-500/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-warning-500/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-success-500/80" />
                </div>
                <span className="font-mono text-xs text-navy-400 dark:text-navy-500">engineering-focus.ts</span>
                <Terminal className="h-4 w-4 text-navy-400 dark:text-navy-500" />
              </div>

              <div className="p-6 sm:p-8">
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent-600/10 text-accent-700 dark:text-accent-300">
                    <ShieldCheck className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-navy-400 dark:text-navy-500">How I work</p>
                    <h2 className="mt-1 text-xl font-bold tracking-tight text-navy-900 dark:text-navy-50">Build with purpose.</h2>
                    <p className="mt-2 text-sm leading-6 text-navy-600 dark:text-navy-300">Understand the problem, build carefully, test the important paths, and improve what matters.</p>
                  </div>
                </div>

                <div className="mt-7 space-y-3">
                  {focusAreas.map((area, index) => (
                    <div key={area} className="flex items-center gap-3 rounded-xl border border-navy-200/70 bg-navy-50/80 px-4 py-3 dark:border-navy-700/70 dark:bg-navy-950/60">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent-600/10 font-mono text-xs font-bold text-accent-700 dark:text-accent-300">
                        0{index + 1}
                      </span>
                      <span className="text-sm font-medium text-navy-700 dark:text-navy-200">{area}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-6 rounded-xl bg-navy-950 p-4 font-mono text-xs leading-6 text-slate-300 shadow-inner">
                  <p><span className="text-sky-300">const</span> approach = {'{'}</p>
                  <p className="pl-4">build: <span className="text-emerald-300">'useful software'</span>,</p>
                  <p className="pl-4">quality: <span className="text-emerald-300">'verify, then improve'</span></p>
                  <p>{'}'};</p>
                </div>
              </div>
            </div>
            <p className="mt-4 text-center text-xs text-navy-400 dark:text-navy-500">Practical projects. Continuous learning. Engineering with care.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
