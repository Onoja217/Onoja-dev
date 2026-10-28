import { Link } from '@/lib/router';
import { Github, Mail, Code2, ArrowUpRight } from 'lucide-react';
import { profile } from '@/data/portfolio';

const footerLinks = [
  { label: 'About', href: '/#about' },
  { label: 'Skills', href: '/#skills' },
  { label: 'Projects', href: '/#projects' },
  { label: 'Approach', href: '/#approach' },
  { label: 'Contact', href: '/#contact' },
];

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="relative z-10 shrink-0 border-t border-navy-200/70 bg-white dark:border-navy-800/70 dark:bg-navy-950">
      <div className="container-content py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-3">
            <Link to="/" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-accent-400 ring-1 ring-accent-500/30 dark:bg-navy-800">
                <Code2 className="h-5 w-5" />
              </span>
              <span className="font-semibold text-navy-900 dark:text-navy-50">Onoja.dev</span>
            </Link>
            <p className="max-w-xs text-sm text-navy-500 dark:text-navy-400">
              Building practical software solutions, backend services, and web applications that solve real-world problems.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-navy-400 dark:text-navy-500">
              Navigation
            </h3>
            <ul className="mt-4 space-y-2.5">
              {footerLinks.map((l) => (
                <li key={l.label}>
                  <Link
                    to={l.href}
                    className="text-sm text-navy-600 transition-colors hover:text-accent-600 dark:text-navy-300 dark:hover:text-accent-400"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-navy-400 dark:text-navy-500">
              Connect
            </h3>
            <ul className="mt-4 space-y-2.5">
              <li>
                <a
                  href={`mailto:${profile.email}`}
                  className="inline-flex items-center gap-2 text-sm text-navy-600 transition-colors hover:text-accent-600 dark:text-navy-300 dark:hover:text-accent-400"
                >
                  <Mail className="h-4 w-4" /> {profile.email}
                </a>
              </li>
              <li>
                <a
                  href={profile.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-sm text-navy-600 transition-colors hover:text-accent-600 dark:text-navy-300 dark:hover:text-accent-400"
                >
                  <Github className="h-4 w-4" /> GitHub
                  <ArrowUpRight className="h-3 w-3" />
                </a>
              </li>
              {profile.linkedin && (
                <li>
                  <a
                    href={profile.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-sm text-navy-600 transition-colors hover:text-accent-600 dark:text-navy-300 dark:hover:text-accent-400"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" /> LinkedIn
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-navy-200/70 pt-6 text-sm text-navy-500 dark:border-navy-800/70 dark:text-navy-400 sm:flex-row">
          <p>Onoja Monday Ojonugba — Software Engineer</p>
          <p>© {year} · All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
