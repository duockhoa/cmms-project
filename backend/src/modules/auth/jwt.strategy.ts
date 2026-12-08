import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { passportJwtSecret } from 'jwks-rsa';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { HrmIdentityService } from './hrm-identity.service';

const bearerToken = ExtractJwt.fromAuthHeaderAsBearerToken();
const accessCookieNames = new Set(['accessToken', 'access_token', 'token', 'jwt']);

const accessTokenFromRequest = (request: any): string | null => {
  const explicitToken = bearerToken(request);
  if (explicitToken) return explicitToken;

  const tokens = new Set<string>();
  const addCookieToken = (name: string, value: unknown) => {
    if (accessCookieNames.has(name) && typeof value === 'string' && value.length > 20) {
      tokens.add(value);
    }
  };

  try {
    for (const part of (request?.headers?.cookie || '').split(';')) {
      const index = part.indexOf('=');
      if (index > 0) {
        const name = part.slice(0, index).trim();
        if (accessCookieNames.has(name)) {
          addCookieToken(name, decodeURIComponent(part.slice(index + 1).trim()));
        }
      }
    }
    if (request?.cookies && typeof request.cookies === 'object') {
      for (const name of accessCookieNames) addCookieToken(name, request.cookies[name]);
    }
  } catch {
    return null;
  }

  if (tokens.size > 1) return null;
  const cookieToken = tokens.values().next().value;
  const queryToken = request?.query?.token || request?.query?.accessToken;
  return cookieToken || (typeof queryToken === 'string' ? queryToken : null);
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  private readonly hrmMode: boolean;

  public static invalidateCache(_userIdOrSub?: string) {
    // Local permissions/status are read on every request. They do not invalidate HRM identity caches.
  }

  constructor(configService: ConfigService, private prisma: PrismaService, private identities: HrmIdentityService) {
    const hrmJwtSecret = configService.get<string>('HRM_JWT_SECRET');
    
    super(
      hrmJwtSecret 
        ? {
            jwtFromRequest: accessTokenFromRequest,
            ignoreExpiration: false,
            secretOrKey: hrmJwtSecret,
            passReqToCallback: true,
          }
        : {
            jwtFromRequest: accessTokenFromRequest,
            ignoreExpiration: false,
            audience: configService.get<string>('KEYCLOAK_AUDIENCE'),
            issuer: configService.get<string>('KEYCLOAK_ISSUER'),
            algorithms: ['RS256'],
            secretOrKeyProvider: passportJwtSecret({
              cache: true,
              rateLimit: true,
              jwksRequestsPerMinute: 5,
              jwksUri: configService.get<string>('KEYCLOAK_JWKS_URI'),
            }),
            passReqToCallback: true,
          }
    );
    this.hrmMode = Boolean(hrmJwtSecret);
    
    if (!hrmJwtSecret) {
      const jwksUri = configService.get<string>('KEYCLOAK_JWKS_URI');
      const issuer = configService.get<string>('KEYCLOAK_ISSUER');
      const audience = configService.get<string>('KEYCLOAK_AUDIENCE');
      if (!jwksUri || !issuer || !audience) {
        throw new Error(
          'CRITICAL CONFIGURATION ERROR: You must define HRM_JWT_SECRET or Keycloak environment variables.',
        );
      }
    }
  }

  async validate(req: any, payload: any) {
    let dbUser: any;
    let identity: any;
    let verifiedProfile: any;
    if (this.hrmMode) {
      const token = accessTokenFromRequest(req);
      if (!token) throw new UnauthorizedException('Thiếu phiên đăng nhập.');
      // /users/me resolves the HRM primary key; token sub may be an employee code.
      const force = /\/auth\/(me|session)(?:\?|$)/.test(req.originalUrl || req.url || '');
      const profile = await this.identities.validateSession(token, force);
      verifiedProfile = profile;
      dbUser = await this.identities.resolve(profile);
      identity = { provider: 'hrm', subject: String(profile.id) };
    } else {
      // Keycloak subjects must not be matched against HRM employee ids or names.
      const subject = payload?.sub;
      if (!subject || typeof subject !== 'string') throw new UnauthorizedException('Token thiếu định danh.');
      dbUser = await this.prisma.user.findUnique({ where: { id: subject }, include: { customRole: true } });
      if (!dbUser || dbUser.dataSource === 'HRM') throw new UnauthorizedException('Tài khoản Keycloak chưa được liên kết với QLTB.');
      identity = { provider: payload.iss, subject };
    }
    if (!dbUser.isActive || dbUser.accessBlocked || dbUser.mergedIntoId) throw new UnauthorizedException('Tài khoản QLTB đã ngừng hoạt động.');
    return {
      id: dbUser.id, email: verifiedProfile?.email || dbUser.email, name: verifiedProfile?.name || dbUser.name, hrmId: dbUser.hrmId,
      avatar: verifiedProfile ? (verifiedProfile.avatar || null) : dbUser.avatar,
      position: verifiedProfile?.position || dbUser.specialty,
      role: dbUser.customRole?.isActive === false ? 'USER' : dbUser.role,
      roles: dbUser.customRole?.isActive === false ? ['USER'] : [dbUser.role, dbUser.customRole?.name].filter(Boolean),
      scope: payload.scope || '', department: dbUser.department,
      isActive: dbUser.isActive, accessBlocked: dbUser.accessBlocked || false,
      managedDepartments: dbUser.managedDepartments || null,
      roleId: dbUser.roleId || null, customRole: dbUser.customRole || null,
      customPermissions: dbUser.customPermissions || null,
      dataScopeOverride: dbUser.dataScopeOverride || null,
      identity,
      localUser: dbUser,
    };
  }
}
