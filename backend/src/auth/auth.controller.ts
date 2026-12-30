import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import {
  ApiConflictResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_MS,
  accessCookieName,
  refreshCookieName,
  refreshCookiePath,
  sessionTypeOf,
} from './auth.constants';
import { AuthService, Session } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { PatientLoginDto } from './dto/patient-login.dto';
import { PatientRegisterDto } from './dto/patient-register.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { StaffLoginDto } from './dto/staff-login.dto';
import type { AuthRequest, AuthUser, SubjectType } from './auth.types';

const SESSION_ENDED = 'Your session has ended. Please sign in again.';

// Sign-in and registration are the brute-force targets (card 9.1). Limits are per address and per minute.
const LIMIT_WINDOW_MS = 60_000;
const LOGIN_LIMIT = 10;
const REGISTER_LIMIT = 5;

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: LOGIN_LIMIT, ttl: LIMIT_WINDOW_MS } })
  @Post('staff/login')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Signed in. Tokens are set as HTTP-only cookies.' })
  @ApiUnauthorizedResponse({ description: 'Wrong credentials, or the account is disabled' })
  async staffLogin(@Body() body: StaffLoginDto, @Res({ passthrough: true }) res: Response) {
    const { session, user } = await this.auth.loginStaff(body);
    this.setSessionCookies(res, 'staff', session);
    return { subjectType: 'staff', ...user };
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: LOGIN_LIMIT, ttl: LIMIT_WINDOW_MS } })
  @Post('patients/login')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Signed in. Tokens are set as HTTP-only cookies.' })
  @ApiUnauthorizedResponse({ description: 'Wrong credentials' })
  async patientLogin(@Body() body: PatientLoginDto, @Res({ passthrough: true }) res: Response) {
    const { session, patient } = await this.auth.loginPatient(body);
    this.setSessionCookies(res, 'patient', session);
    return { subjectType: 'patient', ...patient };
  }

  /** Patient self-registration. Signs the new patient in (card 2.1). */
  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: REGISTER_LIMIT, ttl: LIMIT_WINDOW_MS } })
  @Post('patients/register')
  @ApiOkResponse({
    description: 'Account created and signed in. Tokens are set as HTTP-only cookies.',
  })
  @ApiConflictResponse({ description: 'This phone number is already registered in the clinic' })
  async patientRegister(
    @Body() body: PatientRegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { session, patient } = await this.auth.registerPatient(body);
    this.setSessionCookies(res, 'patient', session);
    return { subjectType: 'patient', ...patient };
  }

  /** Rotates the refresh token and issues a new access token. */
  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'New tokens set as cookies' })
  @ApiUnauthorizedResponse({ description: 'No valid refresh token' })
  async refresh(@Req() req: AuthRequest, @Res({ passthrough: true }) res: Response) {
    const type = sessionTypeOf(req.headers);
    if (!type) {
      throw new UnauthorizedException(SESSION_ENDED);
    }
    const session = await this.auth.refresh(req.cookies?.[refreshCookieName(type)]);
    this.setSessionCookies(res, type, session);
    return { ok: true };
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Req() req: AuthRequest, @Res({ passthrough: true }) res: Response): Promise<void> {
    // Only the caller's own session ends. Without a session type there is nothing to end.
    const type = sessionTypeOf(req.headers);
    if (!type) {
      return;
    }
    await this.auth.logout(req.cookies?.[refreshCookieName(type)]);
    this.clearSessionCookies(res, type);
  }

  /** A signed-in staff member changes their own password, for every staff role (ziad, 30 Dec). */
  @Post('staff/password')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Password changed' })
  @ApiUnauthorizedResponse({ description: 'The current password is not right' })
  changeStaffPassword(@CurrentUser() actor: AuthUser, @Body() body: ChangePasswordDto) {
    return this.auth.changeStaffPassword(actor, body.currentPassword, body.newPassword);
  }

  /** A signed-in patient changes their password (card 10.7, D-212). */
  @Post('patients/password')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Password changed' })
  @ApiUnauthorizedResponse({ description: 'The current password is not right' })
  changePassword(@CurrentUser() actor: AuthUser, @Body() body: ChangePasswordDto) {
    return this.auth.changePatientPassword(actor, body.currentPassword, body.newPassword);
  }

  /** Who is signed in. Useful for the frontends to check a session. */
  @Get('me')
  @ApiOkResponse({ description: 'The signed-in subject, with its display name' })
  async me(@CurrentUser() user: AuthUser): Promise<AuthUser & { displayName: string; mustChangePassword: boolean }> {
    return {
      ...user,
      displayName: await this.auth.displayName(user),
      mustChangePassword: await this.auth.mustChangePassword(user),
    };
  }

  private setSessionCookies(res: Response, type: SubjectType, session: Session): void {
    const secure = this.isProduction();
    res.cookie(accessCookieName(type), session.accessToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      path: '/',
      maxAge: ACCESS_TOKEN_TTL_SECONDS * 1000,
    });
    res.cookie(refreshCookieName(type), session.refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      path: this.refreshPath(),
      maxAge: REFRESH_TOKEN_TTL_MS,
    });
  }

  private clearSessionCookies(res: Response, type: SubjectType): void {
    const secure = this.isProduction();
    res.clearCookie(accessCookieName(type), { httpOnly: true, sameSite: 'lax', secure, path: '/' });
    res.clearCookie(refreshCookieName(type), {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      path: this.refreshPath(),
    });
  }

  private refreshPath(): string {
    return refreshCookiePath(this.config.get<string>('API_PATH_PREFIX') ?? '');
  }

  private isProduction(): boolean {
    return this.config.get<string>('NODE_ENV') === 'production';
  }
}
