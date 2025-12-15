/**
 * Template Renderer Utility
 *
 * Handles variable substitution in notification templates
 * Supports {{variable}} syntax with fallback handling
 */

export interface RenderOptions {
  strict?: boolean; // If true, throw error on missing variables
  fallback?: string; // Default value for missing variables
}

/**
 * Renders a template string by replacing {{variable}} placeholders with actual values
 *
 * @param template - Template string with {{variable}} placeholders
 * @param data - Object containing variable values
 * @param options - Rendering options
 * @returns Rendered string with substituted values
 *
 * @example
 * renderTemplate('Hello {{name}}!', { name: 'John' }) // 'Hello John!'
 * renderTemplate('Hi {{name}}, welcome to {{app}}', { name: 'Jane' }, { fallback: 'Unknown' })
 *   // 'Hi Jane, welcome to Unknown'
 */
export function renderTemplate(
  template: string,
  data: Record<string, unknown>,
  options: RenderOptions = {}
): string {
  const { strict = false, fallback = '' } = options;

  return template.replace(/\{\{([^}]+)\}\}/g, (match, variableName) => {
    const trimmedName = variableName.trim();

    // Check if variable exists in data
    if (!(trimmedName in data)) {
      if (strict) {
        throw new Error(`Missing template variable: ${trimmedName}`);
      }
      return fallback;
    }

    const value = data[trimmedName];

    // Handle different types
    if (value === null || value === undefined) {
      return fallback;
    }

    if (typeof value === 'object') {
      return JSON.stringify(value);
    }

    return String(value);
  });
}

/**
 * Validates that all required template variables are present in data
 *
 * @param template - Template string to validate
 * @param data - Data object to validate against
 * @param requiredVars - Optional array of required variable names (extracted from template if not provided)
 * @returns Object with isValid flag and array of missing variables
 *
 * @example
 * validateTemplate('Hello {{name}}!', { name: 'John' })
 *   // { isValid: true, missingVars: [] }
 * validateTemplate('Hi {{name}}, {{greeting}}', { name: 'Jane' })
 *   // { isValid: false, missingVars: ['greeting'] }
 */
export function validateTemplate(
  template: string,
  data: Record<string, unknown>,
  requiredVars?: string[]
): { isValid: boolean; missingVars: string[] } {
  // Extract variables from template if not provided
  const varsToCheck =
    requiredVars ||
    Array.from(new Set(template.match(/\{\{([^}]+)\}\}/g)?.map((v) => v.replace(/\{\{|\}\}/g, '').trim()) || []));

  const missingVars = varsToCheck.filter((varName) => !(varName in data) || data[varName] === null || data[varName] === undefined);

  return {
    isValid: missingVars.length === 0,
    missingVars,
  };
}

/**
 * Extracts all variable names from a template string
 *
 * @param template - Template string to extract from
 * @returns Array of unique variable names
 *
 * @example
 * extractVariables('Hello {{name}}, you have {{count}} messages')
 *   // ['name', 'count']
 */
export function extractVariables(template: string): string[] {
  const matches = template.match(/\{\{([^}]+)\}\}/g) || [];
  const variables = matches.map((match) => match.replace(/\{\{|\}\}/g, '').trim());
  return Array.from(new Set(variables));
}

/**
 * Renders notification content for a specific channel
 *
 * @param channel - Delivery channel (email, in_app, push, sms)
 * @param subjectTemplate - Template for subject/title
 * @param bodyTemplate - Template for body content
 * @param htmlTemplate - Template for HTML content (email only)
 * @param data - Variable data for substitution
 * @returns Rendered notification content
 *
 * @example
 * renderNotification('email', 'Welcome {{name}}', 'Hi {{name}}, ...', '<html>...</html>', { name: 'John' })
 *   // { subject: 'Welcome John', body: 'Hi John, ...', html: '<html>John</html>' }
 */
export function renderNotification(
  channel: string,
  subjectTemplate: string | null,
  bodyTemplate: string,
  htmlTemplate: string | null,
  data: Record<string, unknown>
): {
  subject?: string;
  body: string;
  html?: string;
} {
  const result: { subject?: string; body: string; html?: string } = {
    body: renderTemplate(bodyTemplate, data),
  };

  if (subjectTemplate) {
    result.subject = renderTemplate(subjectTemplate, data);
  }

  if (htmlTemplate && channel === 'email') {
    result.html = renderTemplate(htmlTemplate, data);
  }

  return result;
}

/**
 * Safely renders a template with error handling
 *
 * @param template - Template string
 * @param data - Variable data
 * @param options - Rendering options
 * @returns Result object with rendered content or error
 *
 * @example
 * safeRenderTemplate('Hello {{name}}', { name: 'John' })
 *   // { success: true, rendered: 'Hello John' }
 * safeRenderTemplate('Hi {{name}}', {}, { strict: true })
 *   // { success: false, error: 'Missing template variable: name' }
 */
export function safeRenderTemplate(
  template: string,
  data: Record<string, unknown>,
  options: RenderOptions = {}
): { success: boolean; rendered?: string; error?: string } {
  try {
    const rendered = renderTemplate(template, data, options);
    return { success: true, rendered };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
