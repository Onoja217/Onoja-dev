import { FileDown, FileText } from 'lucide-react';
import { useReveal } from '@/hooks/useReveal';
import { profile, projects, skillCategories, certifications } from '@/data/portfolio';

export function Resume() {
  const ref = useReveal<HTMLDivElement>();

  return (
    <section id="resume" className="section-pad scroll-mt-20">
      <div ref={ref} className="reveal container-content">
        <div className="card-surface overflow-hidden">
          <div className="grid gap-0 lg:grid-cols-[1fr_auto]">
            <div className="p-8 sm:p-10">
              <p className="heading-eyebrow">Resume / CV</p>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-navy-900 dark:text-navy-50 sm:text-3xl">
                A summary of my professional background and project work.
              </h2>
              <p className="mt-4 max-w-xl text-navy-600 dark:text-navy-300">
                My resume covers a professional summary, technical skills, featured projects, and
                certifications. A downloadable PDF will be available once a verified CV is supplied —
                I do not generate one from fabricated information.
              </p>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <SummaryItem label="Professional summary" value="Backend, web apps, APIs, security & cloud" />
                <SummaryItem
                  label="Technical skills"
                  value={`${skillCategories.length} categories across languages, tools, and cloud`}
                />
                <SummaryItem label="Featured projects" value={`${projects.length} with case studies`} />
                <SummaryItem
                  label="Certifications"
                  value={`${certifications.length} in AI & security fundamentals`}
                />
              </div>
            </div>

            <div className="flex flex-col items-center justify-center gap-3 border-t border-navy-100 bg-navy-50/50 p-8 dark:border-navy-800 dark:bg-navy-900/40 sm:p-10 lg:border-l lg:border-t-0">
              <FileText className="h-12 w-12 text-navy-300 dark:text-navy-600" />
              {profile.cvPath ? (
                <a href={profile.cvPath} download className="btn-primary w-full justify-center">
                  <FileDown className="h-4 w-4" /> Download CV
                </a>
              ) : (
                <p className="text-center text-sm text-navy-500 dark:text-navy-400">
                  PDF download available once a verified CV is supplied.
                </p>
              )}
              <a
                href={`mailto:${profile.email}`}
                className="btn-secondary w-full justify-center"
              >
                Request my CV by email
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy-400 dark:text-navy-500">
        {label}
      </p>
      <p className="mt-1 text-sm font-medium text-navy-700 dark:text-navy-200">{value}</p>
    </div>
  );
}
