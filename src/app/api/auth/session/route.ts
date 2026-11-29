// POST /api/auth/session, adopts a refresh token that an older build left in

import { bffAttach, bffRequest, bffResponse } from "@/lib/auth-bff";

// No dynamic export: cacheComponents rejects the route segment config

export async function POST(request: Request): Promise<Response> {
  const body = await request.json().catch(() => null);
  return bffResponse(await bffAttach({ ...bffRequest(request), body }));
}
