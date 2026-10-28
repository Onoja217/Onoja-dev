import { useReveal } from '@/hooks/useReveal';

export function About() {
  const ref = useReveal<HTMLDivElement>();

  return (
    <section id="about" className="section-pad scroll-mt-20">
      <div ref={ref} className="reveal container-content">
        <p className="heading-eyebrow">About Me</p>
        <h2 className="mt-3 max-w-2xl text-3xl font-bold tracking-tight text-navy-900 dark:text-navy-50 sm:text-4xl">
          A software engineer focused on building practical, reliable systems.
        </h2>

        <div className="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(240px,0.75fr)_1.6fr]">
          <figure className="mx-auto w-full max-w-sm lg:mx-0">
            <div className="overflow-hidden rounded-3xl border border-navy-200/80 bg-white shadow-xl shadow-navy-900/10 dark:border-navy-700/80 dark:bg-navy-900">
              <img
                src="/profile-photo.jpg"
                alt="Professional portrait of Onoja Monday Ojonugba"
                className="aspect-[3/4] w-full object-cover object-center"
                width={240}
                height={320}
                loading="lazy"
                decoding="async"
              />
            </div>
            <figcaption className="mt-3 text-center text-sm font-medium text-navy-500 dark:text-navy-400 lg:text-left">
              Onoja Monday Ojonugba · Software Engineer
            </figcaption>
          </figure>

          <div className="grid gap-8 md:grid-cols-[1.6fr_1fr]">
            <div className="space-y-5 text-base leading-relaxed text-navy-600 dark:text-navy-300 sm:text-lg">
              <p>
                I am a software developer focused on designing, building, testing, and improving
                practical software solutions that address real-world problems. My experience and
                project work span backend development, web applications, API development, database
                integration, authentication, application security, and cloud deployment.
              </p>
              <p>
                I work with Go, TypeScript, Python, Git, and GitHub, and I continue to strengthen my
                engineering skills through hands-on development, debugging, testing, and deployment.
                My projects include software platforms for community safety, school management, career
                development, and digital services.
              </p>
              <p>
                I value clean code, reliable systems, secure development practices, and technology that
                solves practical problems. My goal is to contribute to meaningful software projects,
                collaborate with engineering teams, and continue growing as a software engineer.
              </p>
            </div>

            <div className="card-surface h-fit p-6">
              <h3 className="text-sm font-semibold uppercase tracking-[0.16em] text-navy-400 dark:text-navy-500">
                My approach to engineering
              </h3>
              <ol className="mt-4 space-y-3 text-sm text-navy-600 dark:text-navy-300">
                {[
                  'Understand the problem',
                  'Design the solution',
                  'Implement it cleanly',
                  'Test it thoroughly',
                  'Resolve defects',
                  'Improve reliability',
                ].map((item, i) => (
                  <li key={item} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-accent-600/10 text-xs font-bold text-accent-600 dark:text-accent-400">
                      {i + 1}
                    </span>
                    {item}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
