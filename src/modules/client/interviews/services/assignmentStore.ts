import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

const evaluationId = z.number().int().positive();
const assignment = z.object({
  evaluationId,
  reviewerId: z.number().int().positive(),
  due: z.iso.date(),
});
export const assignmentChange = z.union([
  assignment.strict(),
  z.object({ evaluationId, remove: z.literal(true) }).strict(),
]);

// One atomic file per evaluation. No names, contact details or interview notes.
export function assignmentStore(companyId: number, root = process.env.CLIENT_FEEDBACK_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), "zdata", "feedback")) {
  const directory = path.join(/*turbopackIgnore: true*/ root, String(z.number().int().positive().parse(companyId)));
  const fileFor = (id: number) => path.join(/*turbopackIgnore: true*/ directory, evaluationId.parse(id) + ".json");
  return {
    async read(id: number) {
      try {
        const data = await readFile(fileFor(id), "utf8");
        return assignment.parse(JSON.parse(data));
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw e;
      }
    },
    async save(value: z.infer<typeof assignmentChange>) {
      const file = fileFor(value.evaluationId);
      if ("remove" in value) {
        await unlink(file).catch((e: NodeJS.ErrnoException) => { if (e.code !== "ENOENT") throw e; });
        return null;
      }
      await mkdir(directory, { recursive: true, mode: 0o700 });
      const temp = file + "." + randomUUID();
      try {
        await writeFile(temp, JSON.stringify(value), { mode: 0o600, flag: "wx" });
        await rename(temp, file);
      } finally {
        await unlink(temp).catch(() => {});
      }
      return value;
    },
  };
}
