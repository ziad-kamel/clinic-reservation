import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { isLanDevOrigin } from './config/lan-dev-origin';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  // Behind a hosting proxy, the client address is the proxy's unless the API trusts it (card 9.3 sets the hop count).
  const trustHops = config.get<number>('TRUST_PROXY_HOPS', 0);
  if (trustHops > 0) {
    const http = app.getHttpAdapter().getInstance() as { set(key: string, value: unknown): void };
    http.set('trust proxy', trustHops);
  }

  // Security headers (card 9.1). The API serves JSON, PDFs and Swagger, so the content security policy is off,
  // because Swagger UI needs inline scripts. Cross-origin reads are allowed, because the two apps call the API.
  app.use(
    helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }),
  );
  app.use(cookieParser());

  const appOrigins = [
    config.getOrThrow<string>('PATIENT_APP_URL'),
    config.getOrThrow<string>('DASHBOARD_APP_URL'),
  ];
  const allowLanDevOrigins = config.get<string>('NODE_ENV') !== 'production';
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (error: Error | null, allow?: boolean) => void,
    ) =>
      callback(
        null,
        !origin || appOrigins.includes(origin) || (allowLanDevOrigins && isLanDevOrigin(origin)),
      ),
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Clinic Reservation API')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swaggerConfig));

  await app.listen(config.get<number>('PORT', 4000));
}

void bootstrap();
