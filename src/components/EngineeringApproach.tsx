import { useReveal } from '@/hooks/useReveal';
import { engineeringSteps } from '@/data/portfolio';

export function EngineeringApproach() {
  const ref = useReveal<HTMLDivElement>();

  return (
    <section id="approach" className="section-pad scroll-mt-20">
      <div ref={ref} className="reveal container-content">
        <div className="max-w-2xl">
          <p className="heading-eyebrow">Engineering Approach</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-navy-900 dark:text-navy-50 sm:text-4xl">
            How I approach building software.
          </h2>
          <p className="mt-4 text-navy-600 dark:text-navy-300">
            This is my working approach — not a claim that every project has completed every step.
          </p>
        </div>

        <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {engineeringSteps.map((s) => (
            <li
              key={s.step}
              className="card-surface card-surface-hover relative overflow-hidden p-6"
            >
              <span className="absolute -right-2 -top-3 select-none text-7xl font-extrabold text-navy-100 dark:text-navy-800">
                {s.step}
              </span>
              <div className="relative">
                <span className="inline-flex h-8 items-center rounded-md bg-accent-600/10 px-2.5 text-xs font-bold text-accent-600 dark:text-accent-400">
                  Step {s.step}
                </span>
                <h3 className="mt-4 text-base font-semibold text-navy-900 dark:text-navy-50">
                  {s.title}
                </h3>
                <p className="mt-2 text-sm text-navy-600 dark:text-navy-300">{s.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
