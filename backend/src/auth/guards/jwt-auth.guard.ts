import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { IS_PUBLIC_KEY, VIEWABLE_ROLES, VIEW_AS_HEADER, accessCookieName, sessionTypeOf } from '../auth.constants';
import type { AccessTokenPayload, AuthRequest } from '../auth.types';

/**
 * Global guard. Every route needs a valid access token (cookie, or Bearer header)
 * unless it is marked @Public().
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthRequest>();
    const token = this.extractToken(request);
    if (!token) {
      throw new UnauthorizedException();
    }

    try {
      const payload = await this.jwt.verifyAsync<AccessTokenPayload>(token, {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      });
      request.user = {
        subjectType: payload.subjectType,
        subjectId: payload.sub,
        clinicId: payload.clinicId,
        role: this.effectiveRole(request, payload),
        actualRole: payload.role,
      };
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }

  /** A chef-admin may view as another role (VIEW_AS_HEADER). Any other token keeps its own role. */
  private effectiveRole(request: AuthRequest, payload: AccessTokenPayload): AccessTokenPayload['role'] {
    const viewAs = request.headers[VIEW_AS_HEADER];
    if (
      payload.role === 'chef_admin' &&
      typeof viewAs === 'string' &&
      (VIEWABLE_ROLES as readonly string[]).includes(viewAs)
    ) {
      return viewAs as AccessTokenPayload['role'];
    }
    return payload.role;
  }

  private extractToken(request: AuthRequest): string | undefined {
    // Only the cookie of the session type the caller names is read (D-181).
    const type = sessionTypeOf(request.headers);
    const fromCookie = type ? request.cookies?.[accessCookieName(type)] : undefined;
    if (fromCookie) {
      return fromCookie;
    }
    const header = request.headers.authorization;
    if (header?.startsWith('Bearer ')) {
      return header.slice('Bearer '.length);
    }
    return undefined;
  }
}
