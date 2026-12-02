// POST /api/chatbot/chat, one message to the customer assistant

import { bffChatbotSend } from "@/lib/chatbot-bff";
import { bffResponse } from "@/lib/auth-bff";

// No dynamic export: cacheComponents rejects the route segment config

export async function POST(request: Request): Promise<Response> {
  const body = await request.json().catch(() => null);
  return bffResponse(await bffChatbotSend(request, body));
}
