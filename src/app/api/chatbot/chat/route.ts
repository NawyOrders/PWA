// POST /api/chatbot/chat, one message to the customer assistant

import { bffChatbotSend } from "@/lib/chatbot-bff";
import { bffResponse } from "@/lib/auth-bff";

// No dynamic export: cacheComponents rejects the route segment config
// At least the client's budget, so the function is not stopped mid-reply
export const maxDuration = 60;

export async function POST(request: Request): Promise<Response> {
  const body = await request.json().catch(() => null);
  return bffResponse(await bffChatbotSend(request, body));
}
