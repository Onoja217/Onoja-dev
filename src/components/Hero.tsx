import { Link } from '@/lib/router';
import { Github, Mail, FileDown, FolderGit2, ArrowDown } from 'lucide-react';
import { profile } from '@/data/portfolio';

export function Hero() {
  return (
    <section className="relative overflow-hidden pt-28 sm:pt-32 lg:pt-40">
      {/* Background accents */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-1/2 top-0 h-[420px] w-[680px] -translate-x-1/2 rounded-full bg-accent-500/10 blur-[120px] dark:bg-accent-600/15" />
        <div
          className="absolute inset-0 opacity-[0.04] dark:opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)',
            backgroundSize: '56px 56px',
            maskImage: 'radial-gradient(ellipse 70% 60% at 50% 35%, black 40%, transparent 100%)',
            WebkitMaskImage: 'radial-gradient(ellipse 70% 60% at 50% 35%, black 40%, transparent 100%)',
          }}
        />
      </div>

      <div className="container-content">
        <div className="mx-auto max-w-3xl text-center">
          <div className="reveal is-visible mb-6 inline-flex items-center gap-2 rounded-full border border-navy-200/70 bg-white/60 px-4 py-1.5 text-xs font-medium text-navy-500 shadow-sm backdrop-blur dark:border-navy-700/60 dark:bg-navy-900/60 dark:text-navy-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success-500/70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-success-500" />
            </span>
            Open to opportunities & collaborations
          </div>

          <h1 className="animate-fade-up text-4xl font-extrabold tracking-tight text-navy-900 dark:text-navy-50 sm:text-5xl lg:text-6xl">
            {profile.name}
          </h1>
          <p className="mt-4 text-lg font-semibold text-accent-600 dark:text-accent-400 sm:text-xl">
            {profile.headline}
          </p>
          <p className="mx-auto mt-5 max-w-2xl text-base text-navy-600 dark:text-navy-300 sm:text-lg">
            “{profile.summary}”
          </p>

          {/* Initials avatar */}
          <div className="mt-10 flex justify-center">
            <div className="relative">
              <div className="flex h-28 w-28 items-center justify-center rounded-2xl bg-gradient-to-br from-navy-800 to-navy-950 text-3xl font-bold text-accent-400 shadow-lg ring-1 ring-accent-500/20 sm:h-32 sm:w-32">
                OM
              </div>
              <div className="absolute -bottom-2 -right-2 flex h-10 w-10 items-center justify-center rounded-xl bg-accent-600 text-white shadow-md">
                <Github className="h-5 w-5" />
              </div>
            </div>
          </div>

          {/* CTAs */}
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link to="/#projects" className="btn-primary">
              <FolderGit2 className="h-4 w-4" /> View My Projects
            </Link>
            {profile.cvPath ? (
              <a href={profile.cvPath} download className="btn-secondary">
                <FileDown className="h-4 w-4" /> Download CV
              </a>
            ) : (
              <Link to="/#resume" className="btn-secondary">
                <FileDown className="h-4 w-4" /> View Resume
              </Link>
            )}
            <Link to="/#contact" className="btn-secondary">
              <Mail className="h-4 w-4" /> Contact Me
            </Link>
            <a
              href={profile.github}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary"
            >
              <Github className="h-4 w-4" /> GitHub
            </a>
          </div>
        </div>

        <div className="mt-14 flex justify-center">
          <Link
            to="/#about"
            className="flex flex-col items-center gap-1 text-navy-400 transition-colors hover:text-accent-500 dark:text-navy-500"
            aria-label="Scroll to About"
          >
            <span className="text-xs font-medium uppercase tracking-[0.16em]">About</span>
            <ArrowDown className="h-4 w-4 animate-bounce" />
          </Link>
        </div>
      </div>
    </section>
  );
}
