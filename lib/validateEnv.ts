/**
 * Environment Variable Validation
 *
 * Validates that all required environment variables are set before the app starts.
 * This prevents mysterious runtime errors and provides clear guidance when variables are missing.
 */

/**
 * Required environment variables for production
 */
const REQUIRED_PRODUCTION_VARS = [
  'EXPO_PUBLIC_SUPABASE_PROD_URL',
  'EXPO_PUBLIC_SUPABASE_PROD_PUBLISHABLE_KEY',
] as const;

/**
 * Required environment variables for local development
 */
const REQUIRED_LOCAL_VARS = [
  'EXPO_PUBLIC_SUPABASE_LOCAL_URL',
  'EXPO_PUBLIC_SUPABASE_LOCAL_PUBLISHABLE_KEY',
] as const;

/**
 * Required environment variables for staging
 */
const REQUIRED_STAGING_VARS = [
  'EXPO_PUBLIC_SUPABASE_STAGING_URL',
  'EXPO_PUBLIC_SUPABASE_STAGING_PUBLISHABLE_KEY',
] as const;

/**
 * Recommended but optional environment variables
 */
const OPTIONAL_VARS = [
  'EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY',
  'EXPO_PUBLIC_BASE_URL',
  'EXPO_PUBLIC_ADMIN_EDGE_KEY',
] as const;

/**
 * Validates environment variables based on current environment
 *
 * Note: Uses static dot notation for process.env access because Expo's Metro
 * bundler only inlines statically-referenced environment variables at build time.
 * Dynamic access via process.env[varName] will not work in production builds.
 *
 * @throws Error if required variables are missing
 */
export function validateEnvironment(): void {
  const environment = process.env.EXPO_PUBLIC_ENVIRONMENT || 'production';
  const missingRequired: string[] = [];
  const missingOptional: string[] = [];

  // Check required variables based on environment (using static references)
  if (environment === 'local') {
    // Local environment - check local Supabase vars
    if (!process.env.EXPO_PUBLIC_SUPABASE_LOCAL_URL) {
      missingRequired.push('EXPO_PUBLIC_SUPABASE_LOCAL_URL');
    }
    if (!process.env.EXPO_PUBLIC_SUPABASE_LOCAL_PUBLISHABLE_KEY) {
      missingRequired.push('EXPO_PUBLIC_SUPABASE_LOCAL_PUBLISHABLE_KEY');
    }
  } else if (environment === 'staging') {
    // Staging environment - check staging Supabase vars
    if (!process.env.EXPO_PUBLIC_SUPABASE_STAGING_URL) {
      missingRequired.push('EXPO_PUBLIC_SUPABASE_STAGING_URL');
    }
    if (!process.env.EXPO_PUBLIC_SUPABASE_STAGING_PUBLISHABLE_KEY) {
      missingRequired.push('EXPO_PUBLIC_SUPABASE_STAGING_PUBLISHABLE_KEY');
    }
  } else {
    // Production environment - check production Supabase vars
    if (!process.env.EXPO_PUBLIC_SUPABASE_PROD_URL) {
      missingRequired.push('EXPO_PUBLIC_SUPABASE_PROD_URL');
    }
    if (!process.env.EXPO_PUBLIC_SUPABASE_PROD_PUBLISHABLE_KEY) {
      missingRequired.push('EXPO_PUBLIC_SUPABASE_PROD_PUBLISHABLE_KEY');
    }
  }

  // Check optional variables (warnings only)
  if (!process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY) {
    missingOptional.push('EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY');
  }
  if (!process.env.EXPO_PUBLIC_BASE_URL) {
    missingOptional.push('EXPO_PUBLIC_BASE_URL');
  }
  if (!process.env.EXPO_PUBLIC_ADMIN_EDGE_KEY) {
    missingOptional.push('EXPO_PUBLIC_ADMIN_EDGE_KEY');
  }

  // Throw error if required variables are missing
  if (missingRequired.length > 0) {
    const errorMessage = [
      `❌ Missing required environment variables for ${environment.toUpperCase()} environment:`,
      '',
      ...missingRequired.map(v => `  - ${v}`),
      '',
      'To fix this:',
      '1. Copy .env.example to .env',
      '2. Fill in the required values',
      environment === 'production'
        ? '3. Add these variables to Vercel (Settings → Environment Variables)'
        : '3. Run `npx supabase start` to get local values',
      '',
      'See .env.example and DEPLOYMENT.md for more information.',
    ].join('\n');

    throw new Error(errorMessage);
  }

  // Warn about missing optional variables (non-blocking)
  if (missingOptional.length > 0) {
    console.warn(
      `⚠️  Missing optional environment variables (some features may not work):\n` +
      missingOptional.map(v => `  - ${v}`).join('\n')
    );
  }

  // Log success
  console.log(`✅ Environment validation passed (${environment.toUpperCase()})`);
}

/**
 * Gets environment variable with validation
 *
 * @param key - Environment variable key
 * @param fallback - Optional fallback value
 * @returns The environment variable value
 * @throws Error if variable is required but missing (and no fallback provided)
 */
export function getEnv(key: string, fallback?: string): string {
  const value = process.env[key];

  if (!value && !fallback) {
    throw new Error(
      `Environment variable ${key} is required but not set.\n` +
      'See .env.example for configuration.'
    );
  }

  return value || fallback!;
}

/**
 * Checks if we're running in production
 */
export function isProduction(): boolean {
  const environment = process.env.EXPO_PUBLIC_ENVIRONMENT || 'production';
  return environment === 'production';
}

/**
 * Checks if we're running in local development
 */
export function isLocal(): boolean {
  const environment = process.env.EXPO_PUBLIC_ENVIRONMENT || 'production';
  return environment === 'local';
}

/**
 * Checks if we're running in staging
 */
export function isStaging(): boolean {
  const environment = process.env.EXPO_PUBLIC_ENVIRONMENT || 'production';
  return environment === 'staging';
}
