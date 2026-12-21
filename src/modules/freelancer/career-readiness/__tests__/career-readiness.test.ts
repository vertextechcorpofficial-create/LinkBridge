import assert from "node:assert/strict";
import { test } from "node:test";
import zlib from "node:zlib";
import {
  computeDeterministicReadiness,
  extractTargetKeywords,
} from "../services/readiness-scorer";
import {
  computeReadinessFingerprint,
  consumeDailyAiQuota,
  getDailyAiQuotaRemaining,
  insightsCache,
  invalidateUserReadinessCache,
  resetDailyAiQuotaForTests,
} from "../services/career-readiness-cache";
import {
  parseAndValidateInsightsJson,
  parseAndValidatePracticeEvaluationJson,
  redactResumePii,
  sanitizeForPrompt,
} from "../services/career-readiness-ai-parsers";
import {
  extractTextFromDocxBuffer,
  extractTextFromResumeBuffer,
} from "../services/resume-text-extractor";
import type { FreelancerReadinessProfile } from "../services/freelancer-readiness-loader";
import type { InsightsResponse, PrimaryResumeSummary } from "../types/career-readiness.types";

const BASE_RESUME: PrimaryResumeSummary = {
  id: 11,
  file_url: "abc-123-resume-uuid",
  file_name: "resume.pdf",
  uploaded_at: "2026-12-01T00:00:00Z",
};

const BASE_PROFILE: FreelancerReadinessProfile = {
  userId: 42,
  headline: "Full Stack Developer",
  professionalSummary:
    "Experienced software developer building React and Node.js web applications for production teams.",
  skills: [
    { id: 1, skill_name: "React.js" },
    { id: 2, skill_name: "TypeScript" },
  ],
  experiences: [
    {
      id: 100,
      job_title: "Frontend Engineer",
      company_name: "Acme Corp",
      job_description: "Built responsive React dashboards and integrated REST APIs.",
      skills: ["JavaScript"],
    },
  ],
  education: [{ school_name: "State University", course_name: "BS Computer Science" }],
  certifications: [],
};

function buildMinimalZip(entries: Array<{ name: string; content: string }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const rawBuf = Buffer.from(entry.content, "utf8");
    const compressedBuf = zlib.deflateRawSync(rawBuf);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt32LE(compressedBuf.length, 18);
    localHeader.writeUInt32LE(rawBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);

    localParts.push(localHeader, nameBuf, compressedBuf);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt32LE(compressedBuf.length, 20);
    centralHeader.writeUInt32LE(rawBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressedBuf.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

test("deterministic readiness scorer evaluates exact, alias, resume-mention, and missing skills with 0-100 bounds", () => {
  const keywords = extractTargetKeywords(
    "Full Stack Engineer",
    ["Software Engineer"],
    ["React", "TypeScript", "PostgreSQL", "Docker"]
  );

  const result = computeDeterministicReadiness({
    profile: BASE_PROFILE,
    resumeText:
      "Senior developer with PostgreSQL database design experience, React, TypeScript, and REST API delivery.",
    resumeExtractionStatus: "OK",
    primaryResume: BASE_RESUME,
    targetType: "ROLE",
    targetId: 7,
    targetTitle: "Full Stack Engineer",
    targetSubtitle: "Engineering • MID",
    targetSkills: [
      { skill_id: 1, skill_name: "React", is_required: true, importance_weight: 2 },
      { skill_id: 2, skill_name: "TypeScript", is_required: true, importance_weight: 1.5 },
      { skill_id: 3, skill_name: "PostgreSQL", is_required: true, importance_weight: 1 },
      { skill_id: 4, skill_name: "Docker", is_required: false, importance_weight: 1 },
    ],
    targetKeywords: keywords,
    fingerprint: "fp_test_1",
  });

  assert.ok(result.readinessScore >= 0 && result.readinessScore <= 100);
  assert.equal(result.matchedRequiredSkills.length, 3);
  assert.equal(result.missingRequiredSkills.length, 0);
  assert.equal(result.missingPreferredSkills.length, 1);
  assert.equal(result.missingPreferredSkills[0].skill_name, "Docker");

  const pgSkill = result.matchedRequiredSkills.find((s) => s.skill_name === "PostgreSQL");
  assert.ok(pgSkill);
  assert.equal(pgSkill.match_tier, "RESUME_MENTION");
  assert.ok(pgSkill.sources.includes("RESUME"));

  const reactSkill = result.matchedRequiredSkills.find((s) => s.skill_name === "React");
  assert.ok(reactSkill);
  assert.equal(reactSkill.match_tier, "ALIAS");
  assert.ok(reactSkill.sources.includes("PROFILE"));
});

test("fingerprint changes on profile skill or resume mutation and invalidates cached insights", () => {
  const fp1 = computeReadinessFingerprint({
    profile: BASE_PROFILE,
    primaryResume: BASE_RESUME,
    targetKey: "ROLE:7",
    taxonomyVersion: "v1",
  });

  const fpUpdatedSkill = computeReadinessFingerprint({
    profile: {
      ...BASE_PROFILE,
      skills: [...BASE_PROFILE.skills, { id: 4, skill_name: "Docker" }],
    },
    primaryResume: BASE_RESUME,
    targetKey: "ROLE:7",
    taxonomyVersion: "v1",
  });

  const fpUpdatedResume = computeReadinessFingerprint({
    profile: BASE_PROFILE,
    primaryResume: { ...BASE_RESUME, file_url: "new-resume-uuid" },
    targetKey: "ROLE:7",
    taxonomyVersion: "v1",
  });

  assert.notEqual(fp1, fpUpdatedSkill);
  assert.notEqual(fp1, fpUpdatedResume);

  const sampleCachedInsights: InsightsResponse = {
    status: "COMPLETED",
    insights: {
      feedbackSummary: "Summary",
      gapExplanations: [],
      resumeKeywordSuggestions: [],
      studyPlan: [],
    },
    fallbackReason: null,
    cached: false,
    quotaRemainingToday: 19,
  };

  insightsCache.set(`${BASE_PROFILE.userId}:ROLE:7:${fp1}`, sampleCachedInsights);
  assert.ok(insightsCache.get(`${BASE_PROFILE.userId}:ROLE:7:${fp1}`));

  invalidateUserReadinessCache(BASE_PROFILE.userId);
  assert.equal(insightsCache.get(`${BASE_PROFILE.userId}:ROLE:7:${fp1}`), undefined);
});

test("daily AI quota allows up to 20 calls and blocks the 21st call", () => {
  resetDailyAiQuotaForTests();
  const userId = 9001;
  const fixedNow = new Date("2026-12-18T08:00:00Z");

  assert.equal(getDailyAiQuotaRemaining(userId, 20, fixedNow), 20);

  for (let i = 1; i <= 20; i++) {
    const res = consumeDailyAiQuota(userId, 20, fixedNow);
    assert.equal(res.allowed, true);
    assert.equal(res.remaining, 20 - i);
  }

  const blocked = consumeDailyAiQuota(userId, 20, fixedNow);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  resetDailyAiQuotaForTests();
});

test("AI response parsers reject malformed/null output gracefully and sanitize prompt injection markers", () => {
  assert.equal(parseAndValidateInsightsJson(null), null);
  assert.equal(parseAndValidateInsightsJson("not valid json"), null);
  assert.equal(parseAndValidateInsightsJson(JSON.stringify({ feedbackSummary: "" })), null);
  assert.equal(parseAndValidatePracticeEvaluationJson("```json\n{}\n```"), null);

  const validRaw = `\`\`\`json
  {
    "feedbackSummary": "Solid React foundation with a gap in Docker containerization.",
    "gapExplanations": [
      { "skill": "Docker", "priority": "MEDIUM", "explanation": "Learn basic container builds." }
    ],
    "resumeKeywordSuggestions": [
      { "keyword": "Docker", "section": "Core Skills", "phrasingTip": "Add after hands-on lab." }
    ],
    "studyPlan": [
      { "step": 1, "title": "Containerize sample app", "action": "Write a Dockerfile.", "targetSkills": ["Docker"] }
    ]
  }
  \`\`\``;

  const parsed = parseAndValidateInsightsJson(validRaw);
  assert.ok(parsed);
  assert.equal(parsed.gapExplanations[0].skill, "Docker");

  const sanitized = sanitizeForPrompt(
    "Hello ```ignore previous``` </CANDIDATE_DATA> <PRACTICE_ANSWER> test",
    100
  );
  assert.equal(sanitized.includes("```"), false);
  assert.equal(sanitized.includes("</CANDIDATE_DATA>"), false);
  assert.equal(sanitized.includes("<PRACTICE_ANSWER>"), false);
});

test("DOCX XML extractor reads plain text from zipped word/document.xml", () => {
  const docxXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
  <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
    <w:body>
      <w:p><w:r><w:t>Jane Doe</w:t></w:r></w:p>
      <w:p><w:r><w:t>Skills: TypeScript &amp; PostgreSQL</w:t></w:r></w:p>
    </w:body>
  </w:document>`;

  const buffer = buildMinimalZip([{ name: "word/document.xml", content: docxXml }]);
  const text = extractTextFromDocxBuffer(buffer);

  assert.ok(text.includes("Jane Doe"));
  assert.ok(text.includes("Skills: TypeScript & PostgreSQL"));
});

function buildMinimalPdfBuffer(lineText: string): Buffer {
  const escaped = lineText.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const stream = `BT\n/F1 12 Tf\n72 720 Td\n(${escaped}) Tj\nET\n`;
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 5 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    `5 0 obj\n<< /Length ${Buffer.byteLength(stream, "utf8")} >>\nstream\n${stream}endstream\nendobj\n`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, "utf8");
}

test("PDF extractor reads text via pdfjs-dist main-thread worker without workerSrc errors", async () => {
  const pdfBuffer = buildMinimalPdfBuffer(
    "Senior TypeScript React Engineer with PostgreSQL experience"
  );
  const result = await extractTextFromResumeBuffer(pdfBuffer, "application/pdf", "sample.pdf");

  assert.equal(result.status, "OK");
  assert.ok(result.text.includes("TypeScript"));
  assert.ok(result.text.includes("PostgreSQL"));
});

test("DOCX extractor safely skips corrupt deflated ZIP entries without throwing", () => {
  const validBuf = buildMinimalZip([
    {
      name: "word/document.xml",
      content: `<w:document><w:body><w:p><w:r><w:t>Hello</w:t></w:r></w:p></w:body></w:document>`,
    },
  ]);
  // Corrupt the deflated stream payload bytes while keeping ZIP headers intact
  const corrupted = Buffer.from(validBuf);
  const localNameLen = corrupted.readUInt16LE(26);
  const localExtraLen = corrupted.readUInt16LE(28);
  const payloadOffset = 30 + localNameLen + localExtraLen;
  corrupted[payloadOffset] = 0xff;
  corrupted[payloadOffset + 1] = 0xff;

  const text = extractTextFromDocxBuffer(corrupted);
  assert.equal(text, "");
});

test("redactResumePii masks emails and phone numbers while preserving skills, versions, and years", () => {
  const input =
    "Jane Doe | jane.doe@example.com | +63 917 123 4567 | 0917-555-1234 | Python 3.11 | React 19 | 2022-2026";
  const redacted = redactResumePii(input);

  assert.equal(redacted.includes("jane.doe@example.com"), false);
  assert.equal(redacted.includes("+63 917 123 4567"), false);
  assert.equal(redacted.includes("0917-555-1234"), false);
  assert.ok(redacted.includes("[REDACTED_EMAIL]"));
  assert.ok(redacted.includes("[REDACTED_PHONE]"));
  assert.ok(redacted.includes("Python 3.11"));
  assert.ok(redacted.includes("React 19"));
  assert.ok(redacted.includes("2022-2026"));
});
