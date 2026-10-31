import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthenticationError, RequestAuthenticator, Role } from '@onebridge/shared';

export interface AuthenticatedUser {
  personId: string;
  role?: Role;
  tenantId?: string;
}

export const REQUEST_AUTHENTICATOR = 'REQUEST_AUTHENTICATOR';

@Injectable()
export class TenantAuthGuard implements CanActivate {
  constructor(
    @Inject(REQUEST_AUTHENTICATOR)
    private readonly authenticator: RequestAuthenticator
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    try {
      const caller = await this.authenticator.authenticate(req.headers ?? {});
      RequestAuthenticator.applyToHeaders(req.headers, caller);
      req.user = {
        personId: caller.personId,
        role: caller.role,
        tenantId: caller.tenantId,
        scope: caller.scope,
        via: caller.via,
      };
      return true;
    } catch (err) {
      if (err instanceof AuthenticationError) {
        throw new UnauthorizedException({
          type: 'https://tools.ietf.org/html/rfc7807',
          title: 'Unauthorized',
          status: 401,
          detail: 'Your session has expired or is missing. Sign in again.',
        });
      }
      throw err;
    }
  }
}
