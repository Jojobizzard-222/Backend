import { env } from 'process';
import { z } from 'zod';

const configSchema = z.object({
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().url(),
  DATABASE_PORT: z.coerce.number(),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 chars"),
  HASH_PEPPER: z.string().min(16, "HASH_PEPPER must be at least 16 chars"),
  NODE_ENV: z
    .enum(['development', 'staging', 'production', 'test'])
    .default('development'),
});

const _config = configSchema.safeParse(process.env);

if (!_config.success) {
  process.stderr.write(
    `Invalid environment variables: ${JSON.stringify(_config.error.format())}\n`
  );
  process.exit(1);
}

export const config = _config.data;

const appConfigs = {
    isProd: ['prod', 'production'].includes(env.NODE_ENV!),
    isDev: ['dev', 'development'].includes(env.NODE_ENV!),
    isLocalDev: 'local_dev' === env.NODE_ENV!,
    isStaging: env.NODE_ENV === 'staging',
    isTestMode: ['test', 'testing'].includes(env.NODE_ENV!),
    port: config.PORT,
    dbUrl: ['test', 'testing'].includes(env.NODE_ENV!)
        ? env.TEST_DATABASE_URL
        : env.DATABASE_URL,
    dbName: env.DATABASE_NAME,
    dbConfigs: {
        DATABASE_URL: env.DATABASE_URL,
        DATABASE_NAME: env.DATABASE_NAME,
        DATABASE_HOST: env.DATABASE_HOST,
        DATABASE_PORT: env.DATABASE_PORT,
        DATABASE_USERNAME: env.DATABASE_USERNAME,
        DATABASE_PASSWORD: env.DATABASE_PASSWORD,
    },
    environment: env.NODE_ENV || 'dev',
    authConfig: {
        saltRound: 10,
        jwtSecret: env.JWT_SECRET || 'secret',
        hashPepper: env.HASH_PEPPER || '',
        sessionLifeSpan: '2 days',
        maxInactivity: '4 hours',
    },
    seedData: {
        firstName: env.SEED_FIRST_NAME!,
        lastName: env.SEED_LAST_NAME!,
        email: env.SEED_EMAIL!,
        password: env.SEED_PASSWORD!,
        phonePrefix: env.SEED_PHONE_PREFIX!,
        phone: env.SEED_PHONE!,
    },
    platformConfig: {
        name: 'fundable-server',
        description: env.PLATFORM_DESCRIPTION ?? '',
    },
};

export default appConfigs;
