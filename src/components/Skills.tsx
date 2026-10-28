import { useReveal } from '@/hooks/useReveal';
import { skillCategories } from '@/data/portfolio';

export function Skills() {
  const ref = useReveal<HTMLDivElement>();

  return (
    <section id="skills" className="section-pad scroll-mt-20 bg-white dark:bg-navy-900/40">
      <div ref={ref} className="reveal container-content">
        <div className="max-w-2xl">
          <p className="heading-eyebrow">Technical Skills</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-navy-900 dark:text-navy-50 sm:text-4xl">
            Technologies I work with and am developing.
          </h2>
          <p className="mt-4 text-navy-600 dark:text-navy-300">
            These are the tools and technologies I use in my projects and continue to strengthen
            through hands-on development — not a claim of expert-level proficiency in every one.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {skillCategories.map((cat) => {
            const Icon = cat.icon;
            return (
              <div key={cat.title} className="card-surface card-surface-hover p-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-600/10 text-accent-600 dark:text-accent-400">
                    <Icon className="h-5.5 w-5.5" />
                  </span>
                  <h3 className="text-base font-semibold text-navy-900 dark:text-navy-50">
                    {cat.title}
                  </h3>
                </div>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {cat.skills.map((skill) => (
                    <li
                      key={skill}
                      className="rounded-lg bg-navy-100/70 px-3 py-1.5 text-sm font-medium text-navy-700 dark:bg-navy-800/70 dark:text-navy-200"
                    >
                      {skill}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
