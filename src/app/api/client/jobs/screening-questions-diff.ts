// Pure diff helper for syncing vs_job_screening_question without destroying
// existing applicant answers (vs_job_application_answer has ON DELETE CASCADE).

export interface ExistingScreeningQuestion {
  question_id: number;
  question_text: string;
}

export interface ScreeningQuestionDiff {
  keepIds: number[];
  createTexts: string[];
  deleteRows: ExistingScreeningQuestion[];
  blockedDeleteRows: ExistingScreeningQuestion[];
}

export function diffScreeningQuestions(
  existing: ExistingScreeningQuestion[],
  incoming: string[],
  answeredQuestionIds: ReadonlySet<number>
): ScreeningQuestionDiff {
  const normalizedIncoming = incoming
    .map((q) => (typeof q === "string" ? q.trim() : ""))
    .filter((q) => q.length > 0);

  // Group existing rows by normalized text so duplicate texts consume 1:1
  const availableByText = new Map<string, ExistingScreeningQuestion[]>();
  for (const row of existing) {
    const key = (row.question_text ?? "").trim();
    const bucket = availableByText.get(key);
    if (bucket) {
      bucket.push(row);
    } else {
      availableByText.set(key, [row]);
    }
  }

  const keepIds: number[] = [];
  const createTexts: string[] = [];

  for (const text of normalizedIncoming) {
    const bucket = availableByText.get(text);
    const matched = bucket?.shift();
    if (matched) {
      keepIds.push(matched.question_id);
    } else {
      createTexts.push(text);
    }
  }

  const keptSet = new Set(keepIds);
  const deleteRows: ExistingScreeningQuestion[] = [];
  const blockedDeleteRows: ExistingScreeningQuestion[] = [];

  for (const row of existing) {
    if (keptSet.has(row.question_id)) continue;
    if (answeredQuestionIds.has(row.question_id)) {
      blockedDeleteRows.push(row);
    } else {
      deleteRows.push(row);
    }
  }

  return { keepIds, createTexts, deleteRows, blockedDeleteRows };
}
