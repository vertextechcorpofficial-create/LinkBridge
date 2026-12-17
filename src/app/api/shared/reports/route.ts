import { endpoint } from "@/modules/trust-safety/server/api"

export const GET = endpoint("config", "public");
export const POST = endpoint("submit", "any");
