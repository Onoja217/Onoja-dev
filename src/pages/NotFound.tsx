import { Link } from '@/lib/router';
import { Home } from 'lucide-react';
import { usePageMetadata } from '@/hooks/usePageMetadata';

export function NotFound() {
  usePageMetadata(
    'Page not found',
    'The requested page could not be found. Return to the portfolio of Onoja Monday Ojonugba, software engineer.'
  );

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <p className="text-7xl font-extrabold text-accent-600 dark:text-accent-400">404</p>
      <h1 className="mt-4 text-2xl font-bold text-navy-900 dark:text-navy-50">Page not found</h1>
      <p className="mt-2 max-w-sm text-navy-500 dark:text-navy-400">
        The page you're looking for doesn't exist or has moved.
      </p>
      <Link to="/" className="btn-primary mt-6">
        <Home className="h-4 w-4" /> Back home
      </Link>
    </div>
  );
}
