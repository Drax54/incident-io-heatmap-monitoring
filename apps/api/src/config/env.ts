import { z } from 'zod';
import dotenv from 'dotenv';

// Load environment variables from .env file
dotenv.config();

/**
 * Environment variables schema with validation
 * Based on Step 4 requirements from implementation plan
 */
const envSchema = z.object({
  // Server configuration
  PORT: z.coerce.number().default(8787),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  
  // Frontend configuration
  WEB_ORIGIN: z.string().url().default('http://localhost:3000'),
  
  // incident.io API configuration (will be needed for Step 5)
  INCIDENT_API_BASE: z.string().url().default('https://api.incident.io'),
  INCIDENT_API_TOKEN: z.string().optional(), // Optional for Step 2, required later
  
  // Webhook configuration (will be needed for Step 6)
  SVIX_SECRET: z.string().optional(), // Optional for Step 2, required later
  
  // Database configuration
  DATABASE_URL: z.string().default('./data/incidents.sqlite'),
  
  // Logging configuration
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Validates and parses environment variables
 * Exits process if validation fails
 */
export function validateEnv(): Env {
  try {
    return envSchema.parse(process.env);
  } catch (error) {
    console.error('❌ Invalid environment variables:', error);
    process.exit(1);
  }
}

export const env = validateEnv();
