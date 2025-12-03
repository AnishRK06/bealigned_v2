/**
 * Anonymization Utilities
 *
 * Provides functions to anonymize user data in admin interfaces for privacy
 * during demos, screenshares, and presentations.
 */

/**
 * Creates a simple hash from a string (session ID) for consistent anonymization
 * Not cryptographically secure - just for display purposes
 */
function simpleHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash);
}

/**
 * Anonymize a user's name
 * @param sessionId - Reflection session ID to create consistent identifier
 * @returns Anonymized name like "User #12345"
 */
export function anonymizeUserName(sessionId: string): string {
  const hash = simpleHash(sessionId);
  const displayNum = hash % 10000; // Keep it 4 digits max
  return `User #${displayNum.toString().padStart(4, '0')}`;
}

/**
 * Anonymize a user's email
 * @param sessionId - Reflection session ID to create consistent identifier
 * @returns Anonymized email like "user1234@anonymous.local"
 */
export function anonymizeEmail(sessionId: string): string {
  const hash = simpleHash(sessionId);
  const displayNum = hash % 10000; // Keep it 4 digits max
  return `user${displayNum.toString().padStart(4, '0')}@anonymous.local`;
}

/**
 * Anonymize a reflection object's user data
 * @param reflection - Reflection object with user_name and user_email
 * @param enabled - Whether anonymization is enabled
 * @returns Reflection object with anonymized or original user data
 */
export function anonymizeReflection<T extends { id: string; user_name?: string | null; user_email?: string | null }>(
  reflection: T,
  enabled: boolean
): T {
  if (!enabled) {
    return reflection;
  }

  return {
    ...reflection,
    user_name: anonymizeUserName(reflection.id),
    user_email: anonymizeEmail(reflection.id),
  };
}

/**
 * Anonymize an array of reflections
 * @param reflections - Array of reflection objects
 * @param enabled - Whether anonymization is enabled
 * @returns Array of reflections with anonymized or original user data
 */
export function anonymizeReflections<T extends { id: string; user_name?: string | null; user_email?: string | null }>(
  reflections: T[],
  enabled: boolean
): T[] {
  return reflections.map(r => anonymizeReflection(r, enabled));
}
