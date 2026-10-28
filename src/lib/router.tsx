import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { AnchorHTMLAttributes, MouseEvent, ReactElement, ReactNode } from 'react';

type LocationState = {
  pathname: string;
  hash: string;
};

type RouterContextValue = LocationState & {
  navigate: (to: string) => void;
};

const RouterContext = createContext<RouterContextValue | null>(null);

function readLocation(): LocationState {
  return { pathname: window.location.pathname, hash: window.location.hash };
}

export function BrowserRouter({ children }: { children: ReactNode }) {
  const [location, setLocation] = useState<LocationState>(readLocation);

  useEffect(() => {
    const onPopState = () => setLocation(readLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const value = useMemo<RouterContextValue>(
    () => ({
      ...location,
      navigate: (to: string) => {
        const url = new URL(to, window.location.origin);
        window.history.pushState({}, '', `${url.pathname}${url.search}${url.hash}`);
        setLocation({ pathname: url.pathname, hash: url.hash });
      },
    }),
    [location]
  );

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useLocation(): LocationState {
  const context = useContext(RouterContext);
  if (!context) throw new Error('useLocation must be used inside BrowserRouter');
  return context;
}

export function Link({ to, children, ...props }: { to: string; children: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const context = useContext(RouterContext);

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    props.onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!context) return;
    const url = new URL(to, window.location.origin);
    if (url.origin !== window.location.origin) return;
    event.preventDefault();
    context.navigate(`${url.pathname}${url.search}${url.hash}`);
  };

  return <a {...props} href={to} onClick={handleClick}>{children}</a>;
}

type RouteProps = {
  path: string;
  element: ReactElement;
};

export function Route({ element }: RouteProps) {
  return element;
}

export function Routes({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const routes = Array.isArray(children) ? children : [children];
  const routeElements = routes.filter((child): child is ReactElement<RouteProps> => Boolean(child));
  const matched = routeElements.find((route) => matchesPath(route.props.path, pathname));
  return matched?.props.element ?? null;
}

function matchesPath(path: string, pathname: string): boolean {
  if (path === '*') return true;
  const pathParts = path.split('/').filter(Boolean);
  const urlParts = pathname.split('/').filter(Boolean);
  if (pathParts.length !== urlParts.length) return false;
  return pathParts.every((part, index) => part.startsWith(':') || part === urlParts[index]);
}

export function useParams<T extends Record<string, string>>(): Partial<T> {
  const { pathname } = useLocation();
  const params: Record<string, string> = {};
  const pathParts = pathname.split('/').filter(Boolean);
  if (pathParts[0] === 'projects' && pathParts[1]) params.slug = decodeURIComponent(pathParts[1]);
  return params as Partial<T>;
}
