import { Hero } from '@/components/Hero';
import { About } from '@/components/About';
import { Skills } from '@/components/Skills';
import { Projects } from '@/components/Projects';
import { Certifications } from '@/components/Certifications';
import { EngineeringApproach } from '@/components/EngineeringApproach';
import { GitHubActivity } from '@/components/GitHubActivity';
import { Resume } from '@/components/Resume';
import { Contact } from '@/components/Contact';

export function HomePage() {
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
