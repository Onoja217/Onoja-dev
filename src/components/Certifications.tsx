import { Award } from 'lucide-react';
import { useReveal } from '@/hooks/useReveal';
import { certifications } from '@/data/portfolio';

export function Certifications() {
  const ref = useReveal<HTMLDivElement>();

  return (
    <section id="certifications" className="section-pad scroll-mt-20 bg-white dark:bg-navy-900/40">
      <div ref={ref} className="reveal container-content">
        <div className="max-w-2xl">
          <p className="heading-eyebrow">Certifications</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-navy-900 dark:text-navy-50 sm:text-4xl">
            Foundational certifications in AI and security.
          </h2>
          <p className="mt-4 text-navy-600 dark:text-navy-300">
            Selected credentials in AI and security, with verification links included where available.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          {certifications.map((cert) => (
            <div key={cert.title} className="card-surface card-surface-hover flex items-start gap-4 p-6">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent-600/10 text-accent-600 dark:text-accent-400">
                <Award className="h-6 w-6" />
              </span>
              <div className="flex-1">
                <h3 className="text-base font-semibold text-navy-900 dark:text-navy-50">
                  {cert.title}
                </h3>
                <p className="mt-1 text-sm text-navy-500 dark:text-navy-400">
                  Issued by {cert.issuer}
                  {cert.date ? ` · ${cert.date}` : ''}
                </p>
                {cert.link ? (
                  <a
                    href={cert.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block text-sm font-semibold text-accent-600 hover:underline dark:text-accent-400"
                  >
                    {cert.linkLabel ?? 'Verify certificate'} →
                  </a>
                ) : (
                  <p className="mt-2 text-xs italic text-navy-400 dark:text-navy-500">
                    Certificate documentation available upon request
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
