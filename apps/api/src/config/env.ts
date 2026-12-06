import { z } from 'zod';

const EnvSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().default(3000),
    HOST: z.string().default('0.0.0.0'),
    WEB_URL: z.url().default('http://localhost:5173'),
    DATABASE_URL: z.url(),
    BETTER_AUTH_URL: z.url().default('http://localhost:3000'),
    BETTER_AUTH_SECRET: z.string().min(32),
    /** Parent domain shared by web and api in production, e.g. .example.com */
    COOKIE_DOMAIN: z.string().optional(),
    NOMINATIM_URL: z.url().default('https://nominatim.openstreetmap.org'),
    /** Messenger is disabled unless all three are set. */
    FACEBOOK_APP_SECRET: z.string().optional(),
    FACEBOOK_PAGE_ACCESS_TOKEN: z.string().optional(),
    FACEBOOK_VERIFY_TOKEN: z.string().optional(),
    /** Gemini key for the report parser, the fallback when Clairic is set. */
    GOOGLE_GENERATIVE_AI_API_KEY: z.string().optional(),
    GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
    /** Cloudflare Workers AI, for Clairic; it classifies first when both are set. */
    CLOUDFLARE_ACCOUNT_ID: z.string().optional(),
    CLOUDFLARE_API_TOKEN: z.string().optional(),
    CLAIRIC_MODEL: z.string().default('@cf/cloudflare/clairic-flash'),
    /** Email is disabled, and logged instead, unless this is set. */
    SMTP_HOST: z.string().optional(),
    /** 465 uses TLS from the start; others upgrade with STARTTLS. Render's free tier needs 2525. */
    SMTP_PORT: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.coerce.number().int().positive().default(587),
    ),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    /** Sender, e.g. `MIGO <noreply@example.com>`; required with SMTP_HOST. */
    MAIL_FROM: z.string().optional(),
  })
  .refine((env) => !env.SMTP_HOST || env.MAIL_FROM, {
    message: 'MAIL_FROM is required when SMTP_HOST is set',
    path: ['MAIL_FROM'],
  });

export const env = EnvSchema.parse(process.env);
