// POST /api/auth/profile, complete the profile the OTP login proved

import { bffCompleteProfile, bffRequest, bffResponse } from "@/lib/auth-bff";

// No dynamic export and no caching: cacheComponents rejects the route segment config

export async function POST(request: Request): Promise<Response> {
  const body = await request.json().catch(() => null);
  const token =
    body && typeof body === "object" && "accessToken" in body && typeof body.accessToken === "string"
      ? body.accessToken
      : null;
  return bffResponse(await bffCompleteProfile({ ...bffRequest(request), token, body }));
}
