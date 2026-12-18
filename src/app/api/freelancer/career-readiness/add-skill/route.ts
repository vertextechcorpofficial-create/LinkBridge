import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { safeErrorMessage } from "@/lib/api-error";
import { directusItems, directusRequest } from "@/lib/server/directus";
import { invalidateUserReadinessCache } from "@/modules/freelancer/career-readiness/services/career-readiness-cache";
import { addSkillRequestSchema } from "@/modules/freelancer/career-readiness/types/career-readiness.types";
import { requireFreelancerApiSession } from "../_auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface MasterSkillRow {
  id: number;
  skill_name: string;
}

interface UserSkillMapRow {
  id: number;
  skill_id: number;
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireFreelancerApiSession(req);
    if (!auth.ok) return auth.response;
    const { userId } = auth;

    const body = await req.json().catch(() => null);
    const parsed = addSkillRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid skill payload." }, { status: 400 });
    }

    const cleanName = parsed.data.skillName.trim();
    let resolvedSkill: MasterSkillRow | null = null;

    if (parsed.data.skillId) {
      const byId = await directusItems<MasterSkillRow>("vs_master_skills", {
        query: `filter[id][_eq]=${parsed.data.skillId}&fields=id,skill_name&limit=1`,
      });
      if (byId[0]) {
        resolvedSkill = { id: Number(byId[0].id), skill_name: byId[0].skill_name };
      }
    }

    if (!resolvedSkill) {
      const byName = await directusItems<MasterSkillRow>("vs_master_skills", {
        query: `filter[skill_name][_eq]=${encodeURIComponent(cleanName)}&fields=id,skill_name&limit=1`,
      });
      if (byName[0]) {
        resolvedSkill = { id: Number(byName[0].id), skill_name: byName[0].skill_name };
      }
    }

    if (!resolvedSkill) {
      const created = await directusRequest<{ data?: MasterSkillRow }>(
        "/items/vs_master_skills",
        {
          method: "POST",
          body: { skill_name: cleanName },
        }
      );
      if (!created?.data?.id) {
        return NextResponse.json(
          { error: "Failed to register skill in master catalog." },
          { status: 502 }
        );
      }
      resolvedSkill = {
        id: Number(created.data.id),
        skill_name: created.data.skill_name || cleanName,
      };
    }

    const existingMap = await directusItems<UserSkillMapRow>("vs_user_skills_map", {
      query: `filter[user_id][_eq]=${userId}&filter[skill_id][_eq]=${resolvedSkill.id}&fields=id,skill_id&limit=1`,
    });

    let alreadyExisted = false;
    if (existingMap.length > 0) {
      alreadyExisted = true;
    } else {
      await directusRequest("/items/vs_user_skills_map", {
        method: "POST",
        body: {
          user_id: userId,
          skill_id: resolvedSkill.id,
        },
      });
    }

    invalidateUserReadinessCache(userId);
    revalidatePath("/linkbridge/freelancer/profile");

    return NextResponse.json({
      success: true,
      skill: resolvedSkill,
      alreadyExisted,
    });
  } catch (err: unknown) {
    console.error("POST /api/freelancer/career-readiness/add-skill error:", err);
    return NextResponse.json(
      { error: safeErrorMessage(err, "Failed to add skill to your profile.") },
      { status: 500 }
    );
  }
}
