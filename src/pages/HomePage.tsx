import { Hero } from '@/components/Hero';
import { About } from '@/components/About';
import { Skills } from '@/components/Skills';
import { Projects } from '@/components/Projects';
import { Certifications } from '@/components/Certifications';
import { EngineeringApproach } from '@/components/EngineeringApproach';
import { GitHubActivity } from '@/components/GitHubActivity';
import { Resume } from '@/components/Resume';
import { Contact } from '@/components/Contact';
import { usePageMetadata } from '@/hooks/usePageMetadata';

export function HomePage() {
  usePageMetadata(
    'Onoja Monday Ojonugba | Software Engineer',
    'Explore software engineering projects, Go, TypeScript, Python, backend systems, APIs, and cloud applications built by Onoja Monday Ojonugba.'
  );

  return (
    <>
      <Hero />
      <About />
      <Skills />
      <Projects />
      <Certifications />
      <EngineeringApproach />
      <GitHubActivity />
      <Resume />
      <Contact />
    </>
  );
}
