import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  MinLength,
  Min,
  validateSync,
} from 'class-validator';

/** Environment variables the app needs to start. Validated once at boot. */
export class EnvironmentVariables {
  /** Pooled connection (Supabase transaction pooler, port 6543). Used while the app runs. */
  @IsString()
  @IsNotEmpty()
  DATABASE_URL!: string;

  /** Direct or session connection (port 5432). Used only by the Prisma CLI (migrate, seed). */
  @IsString()
  @IsOptional()
  DIRECT_URL?: string;

  /** Signs access tokens. Generate with: openssl rand -base64 48 */
  @IsString()
  @MinLength(32)
  JWT_ACCESS_SECRET!: string;

  @IsOptional()
  @IsIn(['development', 'test', 'production'])
  NODE_ENV: string = 'development';

  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 4000;

  @IsUrl({ require_tld: false })
  PATIENT_APP_URL!: string;

  @IsUrl({ require_tld: false })
  DASHBOARD_APP_URL!: string;

  @IsString()
  CLINIC_TIMEZONE: string = 'Africa/Cairo';

  /** Supabase project URL, for Storage (card 3.4). Optional until test results are used. */
  @IsOptional()
  @IsUrl({ require_tld: false })
  SUPABASE_URL?: string;

  /** Server-side secret key for Storage. Never sent to a browser (D-96). */
  @IsOptional()
  @IsString()
  SUPABASE_SECRET_KEY?: string;

  @IsOptional()
  @IsString()
  STORAGE_BUCKET_TEST_RESULTS: string = 'test-results';

  /**
   * Path the API is served under when a frontend proxies it (production uses "/api" on the Vercel site).
   * Empty when the browser calls the API directly, as in local development. Also moves the refresh cookie's path.
   */
  @IsString()
  @Matches(/^(\/[A-Za-z0-9_-]+)?$/, {
    message: 'API_PATH_PREFIX must be empty, or "/" followed by letters, digits, - or _ (no trailing slash)',
  })
  API_PATH_PREFIX: string = '';
}

export function validateEnv(config: Record<string, unknown>): EnvironmentVariables {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length > 0) {
    throw new Error(`Invalid environment configuration: ${errors.toString()}`);
  }
  return validated;
}
