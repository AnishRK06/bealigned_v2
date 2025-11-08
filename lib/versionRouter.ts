/**
 * Chat Router - Simplified (Single Version)
 *
 * All chat functionality now uses the 'chat' edge function (formerly chat-v7).
 * Version routing has been removed for simplicity.
 */

/**
 * Get the edge function endpoint for chat
 *
 * @returns The chat edge function path
 */
export async function getChatEndpoint(): Promise<string> {
  return '/functions/v1/chat'
}

/**
 * Get the edge function name for direct invocation
 *
 * @returns The edge function name ('chat')
 *
 * @example
 * const functionName = await getChatFunctionName()
 * await supabase.functions.invoke(functionName, { body: {...} })
 */
export async function getChatFunctionName(): Promise<string> {
  return 'chat'
}

/**
 * Get the default chat version
 *
 * @deprecated Version selection removed. Always returns 7 for backward compatibility.
 * @returns Always returns 7
 */
export async function getDefaultChatVersion(): Promise<number> {
  return 7
}
