// src/modules/public/landing-content/defaults.ts
import { ROLE_GUIDES } from "../how-it-works/config";
import type {
  AudienceRole,
  MetricDisplayConfig,
  PublicFaqRecord,
  PublicPageSectionRecord,
  PublicPageSlug,
  PublicRoleGuideStepRecord,
  RoleGuideKey,
  RoleSpotlightPillar,
  WhoWeServePillar,
} from "./types";

export const DEFAULT_AUDIENCE_ROLE_LABELS: Record<AudienceRole | "all", string> = {
  all: "All Questions",
  general: "General",
  employee: "Job Seekers",
  employer: "Employers",
  school: "Schools",
};

export const DEFAULT_ROLE_SPOTLIGHT_PILLARS: RoleSpotlightPillar[] = [
  {
    roleKey: "employee",
    tabLabel: "Job Seekers & Students",
    badge: "Verified Talent Profiles",
    headline: "Turn verified skills and education into faster interviews.",
    description:
      "Build a trusted career profile once, get matched to active roles with AI recommendations, and track every application stage in real time.",
    highlights: [
      "School-verified degrees and identity proof badges that earn instant employer trust",
      "AI-assisted role matching tailored to your skills, location, and work setup",
      "Real-time application tracking, assessments, and direct employer messaging",
    ],
    previewTitle: "Candidate Career Hub",
    previewSubtitle: "Verified credentials + live application pipeline",
    previewItems: [
      {
        title: "BS Computer Science — School Verified",
        meta: "Academic Record Confirmed • Visible to Employers",
        status: "Verified Badge",
        tone: "emerald",
      },
      {
        title: "Full Stack Developer — Remote / Hybrid",
        meta: "Skills & Role Fit • Direct Employer Pipeline",
        status: "Interview Stage",
        tone: "blue",
      },
      {
        title: "Technical Assessment & Portfolio Review",
        meta: "Transparent Stage Updates • Zero Application Fees",
        status: "In Progress",
        tone: "amber",
      },
    ],
    primaryCtaLabel: "Create Job Seeker Account",
    primaryCtaHref: "/signup?role=employee",
    secondaryCtaLabel: "See Job Seeker Guide",
    secondaryCtaHref: "/how-it-works?role=employee",
  },
  {
    roleKey: "employer",
    tabLabel: "Verified Employers",
    badge: "End-to-End Hiring Suite",
    headline: "Hire pre-verified talent and campus graduates with confidence.",
    description:
      "Publish jobs under a verified company profile, manage custom ATS stages and skill assessments, and source verified candidates directly.",
    highlights: [
      "Verified employer badge backed by DTI/SEC and BIR compliance review",
      "Custom hiring pipelines, screening questions, assessments, and interview scheduling",
      "AI candidate ranking plus direct Campus Talent discovery from partner schools",
    ],
    previewTitle: "Employer Hiring Workspace",
    previewSubtitle: "Structured ATS pipelines & verified talent sourcing",
    previewItems: [
      {
        title: "Company Verification & Public Profile",
        meta: "DTI / SEC & BIR Checked • Public Trust Badge",
        status: "Verified Employer",
        tone: "emerald",
      },
      {
        title: "Active Pipeline — Shortlisted Candidates",
        meta: "AI Match Scoring + Verified Academic Credentials",
        status: "Ready for Interview",
        tone: "blue",
      },
      {
        title: "Campus Talent & Direct Invitations",
        meta: "Filter by Course, School, and Core Skills",
        status: "Active Sourcing",
        tone: "purple",
      },
    ],
    primaryCtaLabel: "Register Your Company",
    primaryCtaHref: "/signup?role=employer",
    secondaryCtaLabel: "See Employer Guide",
    secondaryCtaHref: "/how-it-works?role=employer",
  },
  {
    roleKey: "school",
    tabLabel: "Partner Schools",
    badge: "Academic Verification & Placement",
    headline: "Verify graduate credentials and boost campus career outcomes.",
    description:
      "Give your students and alumni institutional credibility, manage course catalogs and rosters, and track placement impact across verified employers.",
    highlights: [
      "Accredited institutional profile for universities, colleges, and technical schools",
      "Standardized course catalog, student rosters, and 1-click education verification",
      "Student job referrals and graduate placement insights in one School Portal",
    ],
    previewTitle: "School Admin Portal",
    previewSubtitle: "Credential verification & graduate placement",
    previewItems: [
      {
        title: "Accredited Institution Profile",
        meta: "CHED / DepEd / TESDA Recognized",
        status: "Verified School",
        tone: "emerald",
      },
      {
        title: "Graduate Credential Requests",
        meta: "Confirm Degree & Batch Against School Roster",
        status: "1-Click Verify",
        tone: "blue",
      },
      {
        title: "Course Catalog & Career Referrals",
        meta: "Connect Students with Verified Hiring Partners",
        status: "Placement Active",
        tone: "purple",
      },
    ],
    primaryCtaLabel: "Register Your School",
    primaryCtaHref: "/school-register",
    secondaryCtaLabel: "See School Guide",
    secondaryCtaHref: "/how-it-works?role=school",
  },
];

export const DEFAULT_METRIC_CONFIGS: MetricDisplayConfig[] = [
  {
    key: "activeJobs",
    label: "Active Job Openings",
    sublabel: "Live roles from verified employers",
    useLiveCount: true,
    customValue: "Live Openings",
  },
  {
    key: "verifiedCompanies",
    label: "Verified Employers",
    sublabel: "Compliance-checked organizations",
    useLiveCount: true,
    customValue: "100% Verified",
  },
  {
    key: "partnerSchools",
    label: "Partner Schools",
    sublabel: "Issuing verified education badges",
    useLiveCount: true,
    customValue: "Campus Network",
  },
  {
    key: "publishedArticles",
    label: "Career Guides",
    sublabel: "Actionable hiring & career insights",
    useLiveCount: true,
    customValue: "Resource Hub",
  },
];

export const DEFAULT_WHO_WE_SERVE: WhoWeServePillar[] = [
  {
    roleKey: "employee",
    title: "For Job Seekers & Students",
    subtitle: "Stand out with verified proof",
    description:
      "Skip repetitive forms and unverified listings. Build one trusted profile backed by verified education and skill credentials.",
    bullets: [
      "Free account creation with zero applicant fees",
      "AI-assisted role recommendations & real-time status updates",
      "Direct communication with verified hiring teams",
    ],
    ctaLabel: "Explore Job Seeker Guide",
    ctaHref: "/how-it-works?role=employee",
  },
  {
    roleKey: "employer",
    title: "For Verified Employers",
    subtitle: "Hire faster with higher signal",
    description:
      "Attract qualified professionals and verified graduates using structured ATS pipelines, assessments, and direct talent search.",
    bullets: [
      "Verified employer profile that boosts applicant confidence",
      "Custom hiring stages, screening questions & interview scheduling",
      "Campus talent discovery from accredited partner schools",
    ],
    ctaLabel: "Explore Employer Guide",
    ctaHref: "/how-it-works?role=employer",
  },
  {
    roleKey: "school",
    title: "For Partner Schools",
    subtitle: "Empower graduates beyond campus",
    description:
      "Protect institutional integrity by verifying student degrees while connecting your graduates directly to active employers.",
    bullets: [
      "Manage approved courses, batches, and student rosters",
      "Approve education verification claims in minutes",
      "Track graduate placement outcomes and employer referrals",
    ],
    ctaLabel: "Explore School Guide",
    ctaHref: "/how-it-works?role=school",
  },
];

export const DEFAULT_PAGE_SECTIONS: Record<PublicPageSlug, Record<string, PublicPageSectionRecord>> = {
  home: {
    hero: {
      page_slug: "home",
      section_key: "hero",
      badge_text: "Verified Career, Hiring & Campus Ecosystem",
      title: "Where verified talent, employers, and schools connect.",
      subtitle:
        "LinkBridge brings together job seekers, compliance-verified employers, and accredited schools in one transparent hiring network across the Philippines.",
      content_json: {
        highlightWord: "connect.",
        showFloatingJobs: true,
        floatingJobsMode: "auto",
        floatingJobIds: [],
        maxFloatingJobs: 3,
        showFloatingPostedDate: true,
        showFloatingCompany: true,
        showFloatingSalary: true,
      },
      display_order: 1,
      is_visible: true,
      status: "PUBLISHED",
      content_version: 1,
    },
    trust_metrics: {
      page_slug: "home",
      section_key: "trust_metrics",
      title: "Live Platform Activity",
      subtitle: "Real-time snapshot of LinkBridge's verified network.",
      badge_text: "Live Ecosystem",
      content_json: {
        metrics: DEFAULT_METRIC_CONFIGS,
        hideZeroCounts: true,
      },
      display_order: 2,
      is_visible: true,
      status: "PUBLISHED",
      content_version: 1,
    },
    ecosystem_spotlight: {
      page_slug: "home",
      section_key: "ecosystem_spotlight",
      badge_text: "Built for Every Role",
      title: "One trusted platform. Three connected portals.",
      subtitle:
        "Whether you're launching your career, scaling a hiring team, or verifying graduates for your institution, LinkBridge is built around your workflow.",
      content_json: {
        pillars: DEFAULT_ROLE_SPOTLIGHT_PILLARS,
      },
      display_order: 3,
      is_visible: true,
      status: "PUBLISHED",
      content_version: 1,
    },
    categories: {
      page_slug: "home",
      section_key: "categories",
      badge_text: "Explore by Field",
      title: "Active Job Categories",
      subtitle: "Browse live opportunities grouped by LinkBridge's role taxonomy.",
      content_json: {},
      display_order: 4,
      is_visible: true,
      status: "PUBLISHED",
      content_version: 1,
    },
    featured_jobs: {
      page_slug: "home",
      section_key: "featured_jobs",
      badge_text: "Now Hiring",
      title: "Featured Opportunities",
      subtitle: "Latest active roles published by compliance-verified employers.",
      content_json: {
        selectionMode: "auto",
        featuredJobIds: [],
        maxJobs: 6,
        showPostedDate: true,
        showSalary: true,
        showSkills: true,
        ctaLabel: "Explore All Jobs",
        ctaHref: "/find-jobs",
        emptyTitle: "No featured roles at this moment",
        emptyDesc:
          "New opportunities are posted regularly by verified employers. Browse our full directory to explore all active openings.",
        emptyCtaLabel: "Browse All Jobs",
        emptyCtaHref: "/find-jobs",
      },
      display_order: 5,
      is_visible: true,
      status: "PUBLISHED",
      content_version: 1,
    },
    verified_network: {
      page_slug: "home",
      section_key: "verified_network",
      badge_text: "Verified Network",
      title: "Trusted Employers & Partner Schools",
      subtitle:
        "Organizations verified on LinkBridge to keep job postings authentic and academic credentials trustworthy.",
      content_json: {
        employersTabLabel: "Verified Employers",
        schoolsTabLabel: "Partner Schools",
        employersCtaLabel: "Browse All Verified Companies",
        employersCtaHref: "/companies",
        schoolsCtaLabel: "Partner as a School",
        schoolsCtaHref: "/school-register",
        emptyEmployersTitle: "Verified Employers Growing Daily",
        emptyEmployersDesc:
          "Register your company to earn the Verified Employer badge and start hiring on LinkBridge.",
        emptyEmployersCtaLabel: "Register Your Company",
        emptyEmployersCtaHref: "/signup?role=employer",
        emptySchoolsTitle: "Become a Verified LinkBridge Partner School",
        emptySchoolsDesc:
          "Help your students and graduates stand out with school-verified education badges and direct employer connections.",
        emptySchoolsCtaLabel: "Register Your School",
        emptySchoolsCtaHref: "/school-register",
      },
      display_order: 6,
      is_visible: true,
      status: "PUBLISHED",
      content_version: 1,
    },
    career_advice: {
      page_slug: "home",
      section_key: "career_advice",
      badge_text: "Career & Hiring Insights",
      title: "Latest from Career Advice",
      subtitle: "Practical guides on interviews, career growth, and market trends.",
      content_json: {
        ctaLabel: "All Career Guides",
        ctaHref: "/career-advice",
        coverTagline: "LinkBridge Career Guide",
        readGuideLabel: "Read guide",
      },
      display_order: 7,
      is_visible: true,
      status: "PUBLISHED",
      content_version: 1,
    },
    faq: {
      page_slug: "home",
      section_key: "faq",
      badge_text: "Quick Answers",
      title: "Frequently Asked Questions",
      subtitle: "Everything you need to know about joining LinkBridge as a job seeker, employer, or school.",
      content_json: { maxItems: 4 },
      display_order: 8,
      is_visible: true,
      status: "PUBLISHED",
      content_version: 1,
    },
    cta: {
      page_slug: "home",
      section_key: "cta",
      badge_text: "Get Started Free",
      title: "Ready to join the LinkBridge ecosystem?",
      subtitle:
        "Choose your dedicated portal to start applying, hiring verified talent, or issuing verified academic credentials.",
      content_json: {
        employeeLabel: "Join as Job Seeker",
        employeeDesc: "Build a verified profile & apply free",
        employerLabel: "Hire as Employer",
        employerDesc: "Verify your company & hire faster",
        schoolLabel: "Partner as School",
        schoolDesc: "Verify graduates & connect campuses",
        jobSeekerTitle: "Ready for your next career move?",
        jobSeekerSubtitle:
          "Explore verified openings from actively hiring organizations and track your applications in real time.",
        employerTitle: "Ready to scale your team?",
        employerSubtitle:
          "Manage your job postings, review verified applicants, and source campus talent across industries.",
        orgTitle: "Manage your organization on LinkBridge",
        orgSubtitle:
          "Access your dashboard to verify records, manage rosters, and monitor platform operations.",
      },
      display_order: 9,
      is_visible: true,
      status: "PUBLISHED",
      content_version: 1,
    },
  },
  "how-it-works": {
    hero: {
      page_slug: "how-it-works",
      section_key: "hero",
      badge_text: "LinkBridge Process Guide",
      title: "How LinkBridge works",
      subtitle:
        "Pick your role to see the exact path from registration and verification to verified hires and graduate outcomes.",
      content_json: {
        verificationReviewTime: "3 - 4 business days",
        ecosystemFlow: [
          {
            step: "01",
            role: "Schools",
            title: "Verify Academic Records",
            desc: "Institutions confirm student degrees and courses against official rosters.",
          },
          {
            step: "02",
            role: "Job Seekers",
            title: "Apply with Verified Proof",
            desc: "Candidates showcase verified credentials and skills to match active jobs.",
          },
          {
            step: "03",
            role: "Employers",
            title: "Hire with Confidence",
            desc: "Verified companies run structured pipelines, assessments, and direct interviews.",
          },
        ],
      },
      display_order: 1,
      is_visible: true,
      status: "PUBLISHED",
      content_version: 1,
    },
    role_meta: {
      page_slug: "how-it-works",
      section_key: "role_meta",
      badge_text: "Role Guides",
      title: "Role Roadmaps",
      subtitle: "Editable per-role headings, onboarding estimates, and closing CTAs.",
      content_json: {
        employee: {
          heading: ROLE_GUIDES.employee.heading,
          introduction: ROLE_GUIDES.employee.introduction,
          totalOnboardingTime: ROLE_GUIDES.employee.totalOnboardingTime,
          summary: ROLE_GUIDES.employee.summary,
          finalCtaTitle: ROLE_GUIDES.employee.finalCta.title,
          finalCtaSubtitle: ROLE_GUIDES.employee.finalCta.subtitle,
        },
        employer: {
          heading: ROLE_GUIDES.employer.heading,
          introduction: ROLE_GUIDES.employer.introduction,
          totalOnboardingTime: ROLE_GUIDES.employer.totalOnboardingTime,
          summary: ROLE_GUIDES.employer.summary,
          finalCtaTitle: ROLE_GUIDES.employer.finalCta.title,
          finalCtaSubtitle: ROLE_GUIDES.employer.finalCta.subtitle,
        },
        school: {
          heading: ROLE_GUIDES.school.heading,
          introduction: ROLE_GUIDES.school.introduction,
          totalOnboardingTime: ROLE_GUIDES.school.totalOnboardingTime,
          summary: ROLE_GUIDES.school.summary,
          finalCtaTitle: ROLE_GUIDES.school.finalCta.title,
          finalCtaSubtitle: ROLE_GUIDES.school.finalCta.subtitle,
        },
      },
      display_order: 2,
      is_visible: true,
      status: "PUBLISHED",
      content_version: 1,
    },
  },
  "about-us": {
    who_we_serve: {
      page_slug: "about-us",
      section_key: "who_we_serve",
      badge_text: "Three-Sided Ecosystem",
      title: "Built for every side of the hiring journey",
      subtitle:
        "LinkBridge connects job seekers, employers, and schools in one verified loop so trust is built into every profile and job opening.",
      content_json: {
        pillars: DEFAULT_WHO_WE_SERVE,
      },
      display_order: 1,
      is_visible: true,
      status: "PUBLISHED",
      content_version: 1,
    },
    trust_commitments: {
      page_slug: "about-us",
      section_key: "trust_commitments",
      badge_text: "Our Standards",
      title: "Why organizations and graduates trust LinkBridge",
      subtitle: "Verification, privacy, and transparency are built into every workflow.",
      content_json: {
        items: [
          {
            title: "Compliance-Checked Employers",
            desc: "Every employer submits business registration documents before publishing verified openings.",
          },
          {
            title: "School-Backed Education Badges",
            desc: "Accredited schools confirm academic claims directly so degrees carry real credibility.",
          },
          {
            title: "Zero Fees for Job Seekers",
            desc: "Creating a profile, verifying credentials, and applying to jobs on LinkBridge is completely free.",
          },
        ],
      },
      display_order: 2,
      is_visible: true,
      status: "PUBLISHED",
      content_version: 1,
    },
    cta: {
      page_slug: "about-us",
      section_key: "cta",
      badge_text: "Get Started",
      title: "Join us in building a verified future of work",
      subtitle:
        "Whether you're a job seeker, a hiring company, or an accredited school — LinkBridge is built for your role.",
      content_json: {
        employeeLabel: "Join as Job Seeker",
        employerLabel: "Register Company",
        schoolLabel: "Partner as School",
        jobSeekerSubtitle: "Browse verified opportunities and connect directly with top companies.",
        employerSubtitle: "Scale your team with verified professionals and seamless hiring workflows.",
        orgSubtitle: "Access your management tools, student records, and platform controls.",
      },
      display_order: 3,
      is_visible: true,
      status: "PUBLISHED",
      content_version: 1,
    },
  },
  companies: {
    hero: {
      page_slug: "companies",
      section_key: "hero",
      badge_text: "Verified Employer Directory",
      title: "Get the full picture before you apply",
      subtitle:
        "Explore compliance-verified employers hiring on LinkBridge — inspect company culture, open positions, and verified organization profiles.",
      content_json: {},
      display_order: 1,
      is_visible: true,
      status: "PUBLISHED",
      content_version: 1,
    },
    trusted_employers: {
      page_slug: "companies",
      section_key: "trusted_employers",
      badge_text: "Trusted Employers Hiring on LinkBridge",
      title: "Companies Hiring Through LinkBridge",
      subtitle:
        "From startups to enterprise organizations, employers use LinkBridge to connect with qualified professionals.",
      content_json: {
        selectionMode: "auto",
        featuredCompanyIds: [],
        onlyWithActiveJobs: false,
        minToAnimate: 6,
        minForTwoRows: 10,
        maxCompanies: 20,
        hideWhenEmpty: true,
      },
      display_order: 2,
      is_visible: true,
      status: "PUBLISHED",
      content_version: 1,
    },
    research_guide: {
      page_slug: "companies",
      section_key: "research_guide",
      badge_text: "Company Insights",
      title: "Explore companies with confidence",
      subtitle:
        "Get to know potential employers in one place — from their mission and workplace culture to open positions and employee insights.",
      content_json: {
        cards: [
          {
            icon: "Building2",
            tone: "primary",
            title: "About",
            description:
              "Learn what the company does, what it stands for, where it's located, and the story behind its organization.",
          },
          {
            icon: "Heart",
            tone: "rose",
            title: "Life & Culture",
            description:
              "Discover the company's values, workplace culture, benefits, and what they aim to offer their people.",
          },
          {
            icon: "Briefcase",
            tone: "blue",
            title: "Open Jobs",
            description:
              "Explore current opportunities, compare roles, and find positions that match your skills and career goals.",
          },
          {
            icon: "DollarSign",
            tone: "emerald",
            title: "Salary Insights",
            description:
              "Get a better understanding of compensation expectations and make more informed career decisions.",
          },
          {
            icon: "MessageSquare",
            tone: "amber",
            title: "Employee Reviews",
            description:
              "Hear from people with experience at the company and gain additional perspectives before you apply.",
          },
          {
            icon: "ShieldCheck",
            tone: "sky",
            title: "Verified Compliance",
            description:
              "Every listed employer passes DTI/SEC and BIR compliance screening before appearing in the public directory.",
          },
        ],
      },
      display_order: 2,
      is_visible: true,
      status: "PUBLISHED",
      content_version: 1,
    },
    employer_cta: {
      page_slug: "companies",
      section_key: "employer_cta",
      badge_text: "For Hiring Teams",
      title: "Want your company featured in the verified directory?",
      subtitle:
        "Create an Employer account, complete verification, and showcase your brand, culture, and active openings to thousands of candidates.",
      content_json: {
        primaryLabel: "Register Your Company",
        primaryHref: "/signup?role=employer",
        secondaryLabel: "How Employer Verification Works",
        secondaryHref: "/how-it-works?role=employer",
      },
      display_order: 3,
      is_visible: true,
      status: "PUBLISHED",
      content_version: 1,
    },
  },
  "career-advice": {
    hero: {
      page_slug: "career-advice",
      section_key: "hero",
      badge_text: "Career Advice & Resources",
      title: "Level up your career game.",
      subtitle:
        "Actionable articles, interview frameworks, and industry insights written to help you stand out and grow in your career.",
      content_json: {
        highlightPhrase: "career game.",
      },
      display_order: 1,
      is_visible: true,
      status: "PUBLISHED",
      content_version: 1,
    },
  },
  "contact-us": {
    hero: {
      page_slug: "contact-us",
      section_key: "hero",
      badge_text: "Support & Partnerships",
      title: "Let's start a conversation.",
      subtitle:
        "Whether you're a job seeker, an employer verifying your company, or a school setting up campus accreditation — our team is ready to help.",
      content_json: {
        quickHelpIntents: [
          {
            roleKey: "employee",
            label: "Job Seeker Support",
            desc: "Profile setup, applications, or account verification help",
            prefillSubject: "Job Seeker Support Inquiry",
          },
          {
            roleKey: "employer",
            label: "Employer Onboarding",
            desc: "Company verification, job postings, or ATS pipeline questions",
            prefillSubject: "Employer Verification & Hiring Inquiry",
          },
          {
            roleKey: "school",
            label: "School Partnerships",
            desc: "Institutional accreditation, rosters, or credential verification",
            prefillSubject: "School Accreditation & Partnership Inquiry",
          },
        ],
      },
      display_order: 1,
      is_visible: true,
      status: "PUBLISHED",
      content_version: 1,
    },
    cta: {
      page_slug: "contact-us",
      section_key: "cta",
      badge_text: "Get Started",
      title: "Ready to get started on LinkBridge?",
      subtitle:
        "Join as a job seeker, verify your company to hire, or partner as an accredited school.",
      content_json: {
        employeeLabel: "Join as Job Seeker",
        employerLabel: "Register Company",
        schoolLabel: "Register School",
        jobSeekerTitle: "Ready to find your next opportunity?",
        jobSeekerSubtitle: "Browse open listings and track your job applications directly.",
        employerTitle: "Looking to hire top talent?",
        employerSubtitle:
          "Manage your active job postings, review applicants, and source verified candidates.",
        orgTitle: "Need administrative support?",
        orgSubtitle:
          "Access your management dashboard or reach out to our dedicated platform support team.",
      },
      display_order: 2,
      is_visible: true,
      status: "PUBLISHED",
      content_version: 1,
    },
  },
  "find-jobs": {
    hero: {
      page_slug: "find-jobs",
      section_key: "hero",
      badge_text: "Verified Job Listings",
      title: "Explore Top Open Jobs Across the Philippines",
      subtitle:
        "Connect directly with compliance-verified employers offering remote, hybrid, and on-site career opportunities.",
      content_json: {
        highlightPhrase: "Top Open Jobs",
      },
      display_order: 1,
      is_visible: true,
      status: "PUBLISHED",
      content_version: 1,
    },
    employer_cta: {
      page_slug: "find-jobs",
      section_key: "employer_cta",
      badge_text: "Hiring Talent?",
      title: "Publish your open roles to verified candidates",
      subtitle:
        "Create a verified employer profile on LinkBridge to post jobs, run skill assessments, and manage applicants in one streamlined ATS.",
      content_json: {
        primaryLabel: "Post a Job",
        primaryHref: "/signup?role=employer",
        secondaryLabel: "How Hiring Works",
        secondaryHref: "/how-it-works?role=employer",
      },
      display_order: 2,
      is_visible: true,
      status: "PUBLISHED",
      content_version: 1,
    },
  },
};

export const DEFAULT_PUBLIC_FAQS: PublicFaqRecord[] = [
  {
    faq_id: -1,
    page_slug: "all",
    audience_role: "general",
    question: "Is registration on LinkBridge free?",
    answer:
      "Yes. Creating a Job Seeker, Employer, or School account on LinkBridge is free, including submitting your verification documents.",
    display_order: 1,
    is_active: true,
  },
  {
    faq_id: -2,
    page_slug: "all",
    audience_role: "general",
    question: "How long does company or school verification take?",
    answer:
      "Company and school accreditation documents are typically reviewed within 3 - 4 business days after submission.",
    display_order: 2,
    is_active: true,
  },
  {
    faq_id: -3,
    page_slug: "all",
    audience_role: "general",
    question: "Can I use more than one role or change roles later?",
    answer:
      "No. Each account holds one dedicated role (Job Seeker, Employer, or School) to protect data privacy and access boundaries. Create a separate account if you need another role.",
    display_order: 3,
    is_active: true,
  },
  {
    faq_id: -4,
    page_slug: "all",
    audience_role: "school",
    question: "How do school-verified education badges work?",
    answer:
      "When a student or graduate lists a degree from a partner school, the institution receives a verification request. Once the school confirms the record against its roster, a verified education badge appears on the candidate's profile.",
    display_order: 4,
    is_active: true,
  },
  {
    faq_id: -5,
    page_slug: "contact-us",
    audience_role: "general",
    question: "How quickly does the LinkBridge team respond?",
    answer:
      "Our support team typically responds within one business day during Philippine business hours (Mon–Fri). Include your company or school name in the subject for faster routing.",
    display_order: 5,
    is_active: true,
  },
  {
    faq_id: -6,
    page_slug: "contact-us",
    audience_role: "employer",
    question: "How can my company start posting jobs on LinkBridge?",
    answer:
      "Register an Employer account, complete your company profile, and upload your DTI/SEC and BIR compliance documents. Once verified, you can publish jobs and review applicants immediately.",
    display_order: 6,
    is_active: true,
  },
];

export function getDefaultRoleGuideSteps(): Record<RoleGuideKey, PublicRoleGuideStepRecord[]> {
  const result: Record<RoleGuideKey, PublicRoleGuideStepRecord[]> = {
    employee: [],
    employer: [],
    school: [],
  };

  (["employee", "employer", "school"] as const).forEach((roleKey) => {
    const guide = ROLE_GUIDES[roleKey];
    result[roleKey] = guide.steps.map((step, index) => ({
      step_id: -(index + 1),
      role_key: roleKey,
      step_number: index + 1,
      title: step.title,
      status_chip: step.statusChip,
      estimated_time: step.estimatedTime,
      description: step.description,
      outcome: step.outcome,
      requirements: step.requirements,
      cta_label: step.action?.label ?? null,
      cta_route: step.action?.route ?? null,
      illustration_slug: step.illustration,
      illustration_alt: step.illustrationAlt,
      is_active: true,
    }));
  });

  return result;
}
