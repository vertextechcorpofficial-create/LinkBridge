// src/modules/public/landing-content/__tests__/landing-content.test.ts
import assert from "node:assert/strict";
import { TtlLruCache } from "../../../../lib/server/ttl-lru-cache";
import {
  DEFAULT_PAGE_SECTIONS,
  DEFAULT_PUBLIC_FAQS,
  getDefaultRoleGuideSteps,
} from "../defaults";
import {
  PUBLIC_PAGE_SLUGS,
  parseFeaturedJobsShowcaseConfig,
  parseHeroFloatingJobsConfig,
  parseTrustedEmployersConfig,
  publicFaqUpsertSchema,
  publicPageSectionUpsertSchema,
  publicRoleGuideStepUpsertSchema,
  resolveFeaturedJobs,
  resolveTrustedCompanies,
} from "../types";

async function runTests() {
  // 1. TtlLruCache eviction, get/set, prefix invalidation, inflight dedup
  const cache = new TtlLruCache<string>({ maxEntries: 2, defaultTtlMs: 5_000 });
  cache.set("sections:home", "a");
  cache.set("sections:about-us", "b");
  // Touch sections:home so sections:about-us becomes LRU
  assert.equal(cache.get("sections:home"), "a");
  cache.set("faqs:all", "c");
  assert.equal(cache.get("sections:about-us"), undefined, "Oldest entry should evict");
  assert.equal(cache.get("sections:home"), "a");
  assert.equal(cache.get("faqs:all"), "c");

  cache.invalidatePrefix("sections:");
  assert.equal(cache.get("sections:home"), undefined);
  assert.equal(cache.get("faqs:all"), "c");

  let calls = 0;
  const [r1, r2] = await Promise.all([
    cache.getOrLoad("stats:live", async () => {
      calls += 1;
      return "ok";
    }),
    cache.getOrLoad("stats:live", async () => {
      calls += 1;
      return "ok";
    }),
  ]);
  assert.equal(r1, "ok");
  assert.equal(r2, "ok");
  assert.equal(calls, 1, "Concurrent getOrLoad calls should dedup inflight");

  // 2. Defaults coverage across all 7 public pages
  for (const slug of PUBLIC_PAGE_SLUGS) {
    assert.ok(
      DEFAULT_PAGE_SECTIONS[slug] && Object.keys(DEFAULT_PAGE_SECTIONS[slug]).length > 0,
      `Missing default sections for ${slug}`
    );
  }
  assert.ok(DEFAULT_PUBLIC_FAQS.length >= 4, "Expected at least 4 default FAQs");

  const steps = getDefaultRoleGuideSteps();
  assert.ok(steps.employee.length > 0);
  assert.ok(steps.employer.length > 0);
  assert.ok(steps.school.length > 0);

  // 3. Zod validation schemas
  const validSection = publicPageSectionUpsertSchema.safeParse({
    page_slug: "home",
    section_key: "hero",
    title: "LinkBridge",
    content_json: { highlightWord: "connect." },
  });
  assert.equal(validSection.success, true);

  const invalidSectionKey = publicPageSectionUpsertSchema.safeParse({
    page_slug: "home",
    section_key: "bad key with spaces!",
  });
  assert.equal(invalidSectionKey.success, false);

  const validFaq = publicFaqUpsertSchema.safeParse({
    page_slug: "contact-us",
    audience_role: "school",
    question: "How do schools get verified?",
    answer: "Upload CHED/DepEd/TESDA documents in the school registration flow.",
  });
  assert.equal(validFaq.success, true);

  const badStepRoute = publicRoleGuideStepUpsertSchema.safeParse({
    role_key: "school",
    step_number: 1,
    title: "Register",
    description: "Create a school account on LinkBridge.",
    cta_route: "javascript:alert(1)",
  });
  assert.equal(badStepRoute.success, false, "Unsafe CTA route must be rejected");

  // 4. Trusted employers CMS config parsing & company selection/ordering
  assert.ok(
    DEFAULT_PAGE_SECTIONS.companies.trusted_employers,
    "Expected companies.trusted_employers default section"
  );

  const parsedCfg = parseTrustedEmployersConfig({
    selectionMode: "pinned_first",
    featuredCompanyIds: [3, 1, 3, -5, "bad"],
    onlyWithActiveJobs: true,
    minToAnimate: 5,
    minForTwoRows: 6, // should clamp to at least minToAnimate + 2 = 7
    maxCompanies: 15,
  });
  assert.equal(parsedCfg.selectionMode, "pinned_first");
  assert.deepEqual(parsedCfg.featuredCompanyIds, [3, 1]);
  assert.equal(parsedCfg.onlyWithActiveJobs, true);
  assert.equal(parsedCfg.minToAnimate, 5);
  assert.equal(parsedCfg.minForTwoRows, 7);
  assert.equal(parsedCfg.maxCompanies, 15);

  const sampleCompanies = [
    { companyId: 1, companyCode: "A", companyName: "Alpha", companyLogo: null, industryName: "IT", activeJobs: 2, verified: true },
    { companyId: 2, companyCode: "B", companyName: "Beta", companyLogo: null, industryName: "Finance", activeJobs: 5, verified: true },
    { companyId: 3, companyCode: "C", companyName: "Gamma", companyLogo: null, industryName: "Health", activeJobs: 0, verified: true },
    { companyId: 2, companyCode: "B", companyName: "Beta", companyLogo: null, industryName: "Finance", activeJobs: 5, verified: true },
  ];

  // Auto mode sorts by activeJobs desc then name asc, and deduplicates
  assert.deepEqual(
    resolveTrustedCompanies(sampleCompanies, { selectionMode: "auto" }).map((c) => c.companyId),
    [2, 1, 3]
  );

  // Curated mode keeps only featured IDs in exact order
  assert.deepEqual(
    resolveTrustedCompanies(sampleCompanies, {
      selectionMode: "curated",
      featuredCompanyIds: [3, 1, 999],
    }).map((c) => c.companyId),
    [3, 1]
  );

  // Pinned + Auto-fill respects activeJobs filter
  assert.deepEqual(
    resolveTrustedCompanies(sampleCompanies, {
      selectionMode: "pinned_first",
      featuredCompanyIds: [1],
      onlyWithActiveJobs: true,
    }).map((c) => c.companyId),
    [1, 2]
  );

  // 5. Hero floating jobs & featured jobs config parsing + resolution
  const floatingCfg = parseHeroFloatingJobsConfig({
    showFloatingJobs: true,
    floatingJobsMode: "curated",
    floatingJobIds: [20, 10, 20, -1],
    maxFloatingJobs: 9, // should clamp to 3
    showFloatingPostedDate: false,
    showFloatingCompany: true,
    showFloatingSalary: false,
  });
  assert.equal(floatingCfg.selectionMode, "curated");
  assert.deepEqual(floatingCfg.featuredJobIds, [20, 10]);
  assert.equal(floatingCfg.maxFloatingJobs, 3);
  assert.equal(floatingCfg.showPostedDate, false);
  assert.equal(floatingCfg.showCompany, true);
  assert.equal(floatingCfg.showSalary, false);

  const gridCfg = parseFeaturedJobsShowcaseConfig({
    selectionMode: "pinned_first",
    featuredJobIds: [10],
    maxJobs: 2,
    showSkills: false,
  });
  assert.equal(gridCfg.selectionMode, "pinned_first");
  assert.equal(gridCfg.maxJobs, 2);
  assert.equal(gridCfg.showSkills, false);

  const sampleJobs = [
    { id: 10, createdAtMs: 1000 },
    { id: 20, createdAtMs: 3000 },
    { id: 30, createdAtMs: 2000 },
  ];
  assert.deepEqual(
    resolveFeaturedJobs(sampleJobs, {
      selectionMode: "auto",
      featuredJobIds: [],
      maxJobs: 3,
    }).map((j) => j.id),
    [20, 30, 10]
  );
  assert.deepEqual(
    resolveFeaturedJobs(sampleJobs, {
      selectionMode: "curated",
      featuredJobIds: [10, 999, 20],
      maxJobs: 3,
    }).map((j) => j.id),
    [10, 20]
  );
  assert.deepEqual(
    resolveFeaturedJobs(sampleJobs, gridCfg).map((j) => j.id),
    [10, 20]
  );

  console.log("All landing-content unit tests passed!");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
