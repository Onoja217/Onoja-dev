import { useEffect, useState } from 'react';
import { Link, useLocation } from '@/lib/router';
import { Menu, X, Moon, Sun, Code2 } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';

const navLinks = [
  { label: 'Home', href: '/' },
  { label: 'About', href: '/#about' },
  { label: 'Skills', href: '/#skills' },
  { label: 'Projects', href: '/#projects' },
  { label: 'Approach', href: '/#approach' },
  { label: 'GitHub', href: '/#github' },
  { label: 'Contact', href: '/#contact' },
];

export function Navbar() {
  const location = useLocation();
  const routeKey = `${location.pathname}${location.search}${location.hash}`;

  return <NavbarContent key={routeKey} />;
}

function NavbarContent() {
  const { theme, toggle } = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'border-b border-navy-200/70 bg-navy-50/85 backdrop-blur-md dark:border-navy-800/80 dark:bg-navy-950/85'
          : 'border-b border-transparent bg-transparent'
      }`}
    >
      <nav className="container-content flex h-16 items-center justify-between">
        <Link to="/" className="group flex items-center gap-2.5" aria-label="Home">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-accent-400 ring-1 ring-accent-500/30 transition-transform group-hover:scale-105 dark:bg-navy-800">
            <Code2 className="h-5 w-5" />
          </span>
          <span className="text-sm font-semibold tracking-tight text-navy-900 dark:text-navy-50">
            Onoja<span className="text-accent-600 dark:text-accent-400">.</span>dev
          </span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {navLinks.map((link) => (
            <Link
              key={link.label}
              to={link.href}
              className="rounded-md px-3 py-2 text-sm font-medium text-navy-600 transition-colors hover:bg-navy-100 hover:text-accent-600 dark:text-navy-300 dark:hover:bg-navy-800 dark:hover:text-accent-400"
            >
              {link.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={toggle}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-lg p-2 text-navy-600 transition-colors hover:bg-navy-100 hover:text-accent-600 dark:text-navy-300 dark:hover:bg-navy-800 dark:hover:text-accent-400"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
          <button
            onClick={() => setOpen((current) => !current)}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-lg p-2 text-navy-600 transition-colors hover:bg-navy-100 dark:text-navy-300 dark:hover:bg-navy-800 md:hidden"
            aria-label="Toggle menu"
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      <div
        className={`overflow-hidden border-t border-navy-200/70 bg-navy-50/95 backdrop-blur-md transition-[max-height] duration-300 ease-out dark:border-navy-800/80 dark:bg-navy-950/95 md:hidden ${
          open ? 'max-h-96' : 'max-h-0'
        }`}
      >
        <div className="container-content flex flex-col py-3">
          {navLinks.map((link) => (
            <Link
              key={link.label}
              to={link.href}
              className="flex min-h-11 items-center rounded-md px-3 py-3 text-sm font-medium text-navy-600 transition-colors hover:bg-navy-100 hover:text-accent-600 dark:text-navy-300 dark:hover:bg-navy-800 dark:hover:text-accent-400"
            >
              {link.label}
            </Link>
          ))}
        </div>
      </div>
    </header>
  );
}
