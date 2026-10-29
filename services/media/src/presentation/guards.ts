import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

export const INTERNAL_SERVICE_KEY = 'INTERNAL_SERVICE_KEY';

@Injectable()
export class ServiceKeyGuard implements CanActivate {
  constructor(@Inject(INTERNAL_SERVICE_KEY) private readonly serviceKey: string) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const provided =
      req.headers['x-service-key'] ||
      (Array.isArray(req.headers['x-service-key']) ? req.headers['x-service-key'][0] : undefined);

    if (!provided || provided !== this.serviceKey) {
      throw new UnauthorizedException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Unauthorized',
        status: 401,
        detail: 'Invalid or missing service key',
      });
    }

    return true;
  }
}
