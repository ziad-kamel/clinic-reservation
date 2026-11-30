import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Prisma CLI (migrate, seed) uses the direct session connection (DIRECT_URL).
// The running app uses the pooled DATABASE_URL through the pg adapter.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env.DIRECT_URL ?? '',
  },
});
