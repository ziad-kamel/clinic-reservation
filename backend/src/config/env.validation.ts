import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { IsInt, IsNotEmpty, IsString, IsUrl, Max, Min, validateSync } from 'class-validator';

/** Environment variables the app needs to start. Validated once at boot. */
export class EnvironmentVariables {
  /** Pooled connection (Supabase transaction pooler, port 6543). Used while the app runs. */
  @IsString()
  @IsNotEmpty()
  DATABASE_URL!: string;

  /** Direct or session connection (port 5432). Used only by the Prisma CLI (migrate, seed). */
  @IsString()
  DIRECT_URL: string = '';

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
