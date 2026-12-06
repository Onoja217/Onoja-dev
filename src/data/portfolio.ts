import type { LucideIcon } from 'lucide-react';
import {
  Code2,
  Terminal,
  Server,
  Database,
  ShieldCheck,
} from 'lucide-react';

export type SkillCategory = {
  title: string;
  icon: LucideIcon;
  skills: string[];
};

export const skillCategories: SkillCategory[] = [
  {
    title: 'Programming Languages',
    icon: Code2,
    skills: ['Go (Golang)', 'TypeScript', 'Python'],
  },
  {
    title: 'Development Tools',
    icon: Terminal,
    skills: ['Git', 'GitHub', 'Linux', 'Command-line workflows'],
  },
  {
    title: 'Backend & APIs',
    icon: Server,
    skills: [
      'REST API development',
      'Backend service development',
      'API integration',
      'Authentication & authorization',
    ],
  },
  {
    title: 'Databases & Cloud',
    icon: Database,
    skills: ['PostgreSQL', 'Supabase', 'Cloud deployment', 'Cloudflare & Render'],
  },
  {
    title: 'Security & Quality',
    icon: ShieldCheck,
    skills: [
      'Cybersecurity fundamentals',
      'Access-control testing',
      'Application debugging',
      'Automated testing & deployment',
    ],
  },
];

export type ProjectStatus = 'live' | 'in-development' | 'pilot-validation';

export type Project = {
  slug: string;
  title: string;
  tagline: string;
  description: string;
  status: ProjectStatus;
  technologies: string[];
  website?: string;
  repository: string;
  repositoryLabel?: string;
  repositoryPublic?: boolean;
  cover: string;
  caseStudy: {
    problem: string;
    objectives: string[];
    role: string[];
    architecture: string;
    architectureSteps?: string[];
    architectureFlows?: { title: string; steps: string[] }[];
    technicalDecisions?: string[];
    qualityEvidence?: string[];
    qualityEvidenceLinks?: { label: string; url: string }[];
    challenges: string;
    testing: string;
  };
};

export const projects: Project[] = [
  {
    slug: 'aije',
    title: 'AIJE',
    tagline: 'Community safety & incident reporting',
    description:
      'A community-focused technology project intended to support incident reporting, emergency communication, and community safety through digital tools.',
    status: 'in-development',
    technologies: ['TypeScript', 'REST APIs', 'Backend integration', 'Notifications'],
    repository: 'https://github.com/Onoja217/AIJE-Development-Roadmap',
    repositoryLabel: 'Project Roadmap',
    cover: 'community-safety',
    caseStudy: {
      problem:
        'Communities need accessible, dependable digital tools to report incidents and coordinate emergency communication. Existing channels are often informal, slow, or lack structure.',
      objectives: [
        'Provide a structured incident reporting workflow.',
        'Support emergency communication between community members.',
        'Build a backend that can receive, store, and route reports reliably.',
        'Keep the interface accessible to a wide range of users.',
      ],
      role: [
        'Designing the reporting workflow and data model.',
        'Building backend integration for receiving and storing reports.',
        'Defining notification and communication pathways.',
        'Documenting the development roadmap and validation plan.',
      ],
      architecture:
        'The project is organized around a reporting workflow that flows from a user-facing form into a backend service, where reports are validated, stored, and surfaced for follow-up. The roadmap repository tracks milestones and validation steps before broader rollout.',
      challenges:
        'Balancing ease of use with the reliability required for safety-related reporting. The design emphasizes clear workflows and validation before any community pilot, rather than assuming production readiness.',
      testing:
        'Validation is currently focused on workflow correctness, input handling, and backend integration. No community pilot is operational until the roadmap milestones are completed and verified.',
    },
  },
  {
    slug: 'school-management-platform',
    title: 'School Management Platform',
    tagline: 'Educational administration & student workflows',
    description:
      'A school management application designed to support educational administration, user roles, student enrollment, attendance, assessments, academic results, and related school workflows.',
    status: 'pilot-validation',
    technologies: ['Go 1.26 build toolchain', 'Gin', 'GORM', 'PostgreSQL', 'Next.js 16', 'React 19', 'TypeScript', 'Cloudflare Workers', 'Render'],
    repository: 'https://github.com/Stonez-Digital/user-management-app',
    cover: 'school-management',
    caseStudy: {
      problem:
        'Schools need a single system to manage students, staff, attendance, assessments, and results across different roles, without relying on fragmented manual processes.',
      objectives: [
        'Support user roles and role-based access for staff and administrators.',
        'Manage student enrollment, attendance, and assessments.',
        'Store and surface academic results reliably.',
        'Integrate the frontend with a persistent backend and database.',
      ],
      role: [
        'Implementing frontend and backend integration.',
        'Designing role-based access control for different user types.',
        'Building and managing the database schema for school records.',
        'Testing functionality and preparing the platform for pilot validation.',
      ],
      architecture:
        'A Next.js 16 / React 19 frontend on Cloudflare Workers communicates over HTTPS with a Gin API deployed on Render and built with the Go 1.26 toolchain. The API applies JWT authentication, server-derived school context and role/permission checks, then routes work through controller, service and repository layers. GORM and versioned migrations manage PostgreSQL persistence; SQLite is also used for local/test workflows.',
      architectureSteps: [
        'Next.js 16 / React 19 web frontend on Cloudflare Workers',
        'HTTPS requests to the Gin API hosted on Render (built with the Go 1.26 toolchain)',
        'JWT authentication, authenticated school context, and role/permission middleware',
        'Controller → service → repository application layers using GORM',
        'PostgreSQL persistence with versioned migrations and tenant-aware relationships',
      ],
      technicalDecisions: [
        'Keep database access behind the Go API; the browser does not connect directly to PostgreSQL.',
        'Derive school context from the authenticated user rather than treating a client-supplied school ID as authority.',
        'Separate HTTP controllers, business services, and repositories to keep request handling, business rules, and persistence distinct.',
        'Use ordered, additive schema migrations and keep SQLite available for local and test workflows.',
      ],
      qualityEvidence: [
        'A focused school-content service test checks school-scoped reads and rejects cross-school gallery writes.',
        'Finance service tests cover cross-school fee/invoice access, enrollment ownership, duplicate payment references, and overpayments.',
        'The Go CI workflow runs go test ./... with Go 1.26.x and a PostgreSQL 16 test service.',
        'The quality programme documents audit scope and explicitly distinguishes planned coverage from completed acceptance; the platform remains in pilot-readiness validation.',
      ],
      qualityEvidenceLinks: [
        { label: 'School content tenant-isolation test', url: 'https://github.com/Stonez-Digital/user-management-app/blob/main/internal/service/school_content_service_test.go' },
        { label: 'Finance integrity and school-isolation tests', url: 'https://github.com/Stonez-Digital/user-management-app/blob/main/internal/service/finance_service_test.go' },
        { label: 'Go CI workflow (Go 1.26.x, PostgreSQL 16, go test ./...)', url: 'https://github.com/Stonez-Digital/user-management-app/blob/main/.github/workflows/go-test.yml' },
        { label: 'Platform-wide quality and reliability programme', url: 'https://github.com/Stonez-Digital/user-management-app/blob/main/docs/platform-quality-program.md' },
      ],
      challenges:
        'Maintaining correct school-level data boundaries across student, academic, finance, guardian, and portal workflows while keeping each role limited to the actions it should perform. The platform remains in pilot-readiness validation rather than being presented as a completed school rollout.',
      testing:
        'Current quality work emphasizes tenant isolation, school-scoped reads and mutations, role/profile consistency, data integrity, and production verification. The project remains in pilot-readiness validation; no real-school pilot is claimed.',
    },
  },
  {
    slug: 'career-care-center',
    title: 'Career Care Center',
    tagline: 'Career development platform',
    description:
      'A digital platform supporting career development and opportunities for interns, mentors, volunteers, and administrators.',
    status: 'live',
    technologies: ['Web application', 'Frontend engineering', 'Integration', 'Deployment'],
    website: 'https://careercarecenter.com.ng/',
    repository: 'https://github.com/Stonez-Digital/career-care-center',
    repositoryPublic: false,
    cover: 'career-care',
    caseStudy: {
      problem:
        'Interns, mentors, volunteers, and administrators need a shared space to coordinate career development opportunities, but these groups are often disconnected by scattered tools and manual coordination.',
      objectives: [
        'Bring interns, mentors, volunteers, and administrators onto one platform.',
        'Surface career development opportunities clearly.',
        'Provide an accessible, deployed web experience.',
        'Integrate frontend interfaces with backend services.',
      ],
      role: [
        'Contributing to web application development and frontend engineering.',
        'Integrating services and supporting the deployed platform.',
        'Helping maintain the live site at careercarecenter.com.ng.',
      ],
      architecture:
        'A deployed web application with distinct areas for each user group. Frontend interfaces connect to backend services that manage users, roles, and opportunity data, with the live site publicly accessible.',
      challenges:
        'Supporting several user types with different needs while keeping the platform usable and deployed. Coordination across roles required careful attention to what each group can see and do.',
      testing:
        'The platform is live and deployed. Ongoing work focuses on maintaining reliability and validating that each role flows work as expected in production.',
    },
  },
  {
    slug: 'stonez-digital-platform',
    title: 'Stonez Digital Platform',
    tagline: 'Software services & digital solutions',
    description:
      'A professional digital platform showcasing software development services, project work, and digital solutions.',
    status: 'live',
    technologies: ['React 18', 'TypeScript', 'Vite', 'Supabase Auth & Database', 'Cloudflare Pages', 'Pages Functions'],
    website: 'https://stonez-digital-platform.pages.dev/',
    repository: 'https://github.com/Stonez-Digital/Stonez-Digital-Platform',
    repositoryPublic: false,
    cover: 'stonez-digital',
    caseStudy: {
      problem:
        'A software development practice needs a clear, professional online presence to present services, project work, and digital solutions to potential clients and collaborators.',
      objectives: [
        'Present software development services and project work professionally.',
        'Demonstrate web application development and deployment capability.',
        'Provide a fast, responsive, publicly accessible site.',
        'Integrate services and content into a cohesive experience.',
      ],
      role: [
        'Building and maintaining the React/TypeScript frontend and overall site structure.',
        'Integrating Supabase authentication, database access, and the contact submission flow.',
        'Deploying and maintaining the site and same-origin Pages Function on Cloudflare Pages.',
      ],
      architecture:
        'A React 18 + TypeScript frontend built with Vite and deployed on Cloudflare Pages. Supabase provides authentication, database access, and the contact Edge Function; a same-origin Cloudflare Pages Function proxies public contact submissions without exposing server credentials in the browser.',
      challenges:
        'Keeping the public contact path dependable while preventing unauthorized access and bot submissions. The design relies on server-side validation, Turnstile, rate limiting, and Supabase Row Level Security rather than trusting browser-side checks alone.',
      testing:
        'Quality work covers linting, TypeScript checks, production builds, and browser regressions. Contact-flow verification includes origin restrictions, bot-token rejection, no-secret rejection, and no-write checks; admin access remains guarded by authentication and database policies.',
    },
  },
  {
    slug: 'fresh-culture-enterprises',
    title: 'Fresh Culture Enterprises',
    tagline: 'Construction, procurement & business support services',
    description:
      'A responsive business platform presenting construction and renovation, procurement and supplies, professional cleaning, facility management, and repairs and general maintenance. Customers can explore services and submit structured enquiries with supporting attachments, while authorized staff manage business content and incoming requests.',
    status: 'live',
    technologies: ['React 18', 'TypeScript', 'Vite', 'Tailwind CSS', 'Supabase Auth', 'PostgreSQL', 'Supabase Storage'],
    website: 'https://freshcultureenterprises.com.ng/',
    repository: 'https://github.com/Onoja217/Fresh-Culture-Enterprises',
    repositoryPublic: false,
    cover: 'fresh-culture-enterprises',
    caseStudy: {
      problem:
        'Customers need a clear way to understand the company’s services and submit detailed project enquiries, while the business needs a central place to review requests and maintain its public-facing content.',
      objectives: [
        'Present the company’s construction, procurement, cleaning, facility management, and repair services.',
        'Provide a structured quote-request and contact workflow for prospective customers.',
        'Allow customers to include supporting photos or documents with quote requests.',
        'Give authorized staff a protected workspace to manage enquiries, projects, testimonials, and company details.',
        'Establish a maintainable foundation for further business operations workflows.',
      ],
      role: [
        'Designing and developing the business website and service information architecture.',
        'Building customer contact and quote-enquiry forms with validation and attachment handling.',
        'Integrating Supabase authentication, database access, and file storage.',
        'Developing the protected staff dashboard and content-management workflows.',
        'Reviewing security, access controls, and production readiness as the platform evolves.',
      ],
      architecture:
        'The React 18 / TypeScript / Vite frontend serves public pages and a protected staff dashboard. Public enquiries and staff-triggered proposal delivery are separate workflows: enquiries use a same-origin Cloudflare Pages Function and server-side Supabase access, while proposal delivery uses an admin-authorized Supabase Edge Function and Resend.',
      architectureFlows: [
        {
          title: 'Public enquiry flow',
          steps: [
            'Customer submits an enquiry through the React 18 / TypeScript / Vite frontend',
            'Same-origin Cloudflare Pages Function receives the public submission',
            'Origin checks, Turnstile verification, bounded request parsing, and rate limiting',
            'Server-side Supabase access stores enquiry data in PostgreSQL and attachments in Storage',
          ],
        },
        {
          title: 'Proposal delivery flow',
          steps: [
            'Authenticated staff member initiates proposal delivery from the protected dashboard',
            'Supabase Edge Function verifies the user session and admin_users membership',
            'Function validates proposal details and retrieves the PDF from Supabase Storage',
            'Resend delivers the proposal email with the validated PDF attachment',
          ],
        },
      ],
      technicalDecisions: [
        'Route public enquiries through a same-origin server function instead of exposing privileged database credentials in the browser.',
        'Verify Turnstile server-side and enforce request-size and rate-limit controls at the public endpoint.',
        'Use Supabase Auth for staff sessions and verify membership in the admin_users table before sending client proposals.',
        'Store proposal documents in Supabase Storage and validate PDF type and size before attaching them to email.',
      ],
      qualityEvidence: [
        'Automated enquiry tests use mocked fetch responses to cover origin restrictions, preview-host fail-closed behavior, oversized streamed bodies, missing secrets, honeypot handling, malformed fields, Turnstile, rate limiting, and attachment validation; they verify handler behavior, not live Supabase or Turnstile integration.',
        'The proposal Edge Function validates the authenticated user and admin membership, checks proposal fields, escapes HTML, and retrieves the PDF from Storage.',
        'The website is live; repository scripts provide TypeScript/build checks and focused security tests.',
      ],
      challenges:
        'The key engineering challenge is to keep quote requests simple for customers while protecting personal information, uploaded files, and staff-only operations. Public service content and private administration must remain clearly separated as the platform grows.',
      testing:
        'The public website is live. Source review confirms that customer-enquiry handling and the protected proposal-email path are implemented, but the inspected automated enquiry tests use mocked external-service responses; they do not establish live Supabase persistence or successful Resend delivery. Production backend delivery was not independently verified in this review. Further business operations features and ongoing improvements remain outside the scope of this live release.',
    },
  },
];

export type Certification = {
  title: string;
  issuer: string;
  date?: string;
  link?: string;
  linkLabel?: string;
};

export const certifications: Certification[] = [
  {
    title: 'Artificial Intelligence Fundamentals',
    issuer: 'IBM SkillsBuild',
    date: 'Dec 5, 2025',
    // The personal badge URL currently returns Credly's “Unable to verify badge” error.
    // Link to IBM SkillsBuild's official credential description until Credly restores verification.
    link: 'https://www.credly.com/org/ibm-skillsbuild/badge/artificial-intelligence-fundamentals',
    linkLabel: 'View official credential details',
  },
  { title: 'Cybersecurity Fundamentals', issuer: 'IBM SkillsBuild', date: undefined, link: 'https://www.credly.com/badges/cae4ee7a-205f-4f57-82c6-c78f8babb79b' },
];

export const profile = {
  name: 'Onoja Monday Ojonugba',
  headline: 'Software Engineer | Go, TypeScript, Python, APIs & Cloud Applications',
  summary:
    'I build practical software solutions, backend services, and web applications designed to solve real-world problems.',
  email: 'onojamondayojonugba@gmail.com',
  github: 'https://github.com/Onoja217',
  githubHandle: 'Onoja217',
  linkedin: 'https://www.linkedin.com/in/onoja-monday-ojonugba-2084b3404/',
  cvPath: '/Onoja_Monday_Ojonugba_CV.pdf',
};

export const engineeringSteps = [
  {
    step: '01',
    title: 'Understand the problem',
    description:
      'Define the requirements clearly and understand the real-world problem before writing any code.',
  },
  {
    step: '02',
    title: 'Plan architecture & data flow',
    description:
      'Map out the system architecture, data flow, and how components will interact before building.',
  },
  {
    step: '03',
    title: 'Build maintainable components',
    description:
      'Implement clean, modular application components that are easy to understand and change.',
  },
  {
    step: '04',
    title: 'Integrate APIs & databases',
    description:
      'Connect backend services, APIs, and databases so data moves reliably across the system.',
  },
  {
    step: '05',
    title: 'Test functionality & permissions',
    description:
      'Test features, error handling, and access controls to confirm the system behaves correctly.',
  },
  {
    step: '06',
    title: 'Deploy, monitor & improve',
    description:
      'Ship the application, monitor its behavior in production, and improve it based on what you learn.',
  },
];
