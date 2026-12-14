import { createHash } from 'node:crypto';
import {
  Controller,
  Get,
  Header,
  Headers,
  Post,
  Req,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedActor } from '@livio/shared';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentActor } from './current-actor.decorator';
import { AuthenticatedRoute } from './authenticated-route.decorator';
import {
  DiscoverOrganizations,
  type OrganizationDiscoveryRequest,
} from './discover-organizations.decorator';

function accessEventId(value: string): string {
  const hex = createHash('sha256').update(value).digest('hex').slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

@ApiTags('Autenticação')
@ApiBearerAuth()
@Controller('auth')
export class AuthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('organizations')
  @Header('Cache-Control', 'no-store')
  @AuthenticatedRoute()
  @DiscoverOrganizations()
  organizations(@Req() request: OrganizationDiscoveryRequest) {
    if (!request.organizationChoices) throw new UnauthorizedException('Sessão não verificada');
    return { items: request.organizationChoices };
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  @AuthenticatedRoute()
  async me(
    @CurrentActor() actor: AuthenticatedActor,
    @Req() request?: OrganizationDiscoveryRequest,
  ) {
    if (!actor.membershipId || !actor.profileId) {
      throw new UnauthorizedException('Contexto de membership inválido');
    }
    const summary = request?.authenticatedSessionSummary;
    if (summary) {
      return {
        user: {
          id: actor.userId,
          profileId: actor.profileId,
          name: summary.fullName,
          email: summary.email,
          clientId: actor.clientId ?? null,
          permissions: actor.permissions,
          isAdministrator: actor.isAdministrator ?? false,
        },
        organization: {
          id: actor.organizationId,
          name: summary.organizationName,
          slug: summary.organizationSlug,
        },
        membershipId: actor.membershipId,
      };
    }
    const membership = await this.prisma.organizationMember.findUniqueOrThrow({
      where: { id: actor.membershipId },
      include: { profile: true, organization: true },
    });
    return {
      user: {
        id: actor.userId,
        profileId: actor.profileId,
        name: membership.profile.fullName,
        email: membership.profile.email,
        clientId: actor.clientId ?? null,
        permissions: actor.permissions,
        isAdministrator: actor.isAdministrator ?? false,
      },
      organization: {
        id: membership.organization.id,
        name: membership.organization.tradeName ?? membership.organization.legalName,
        slug: membership.organization.slug,
      },
      membershipId: membership.id,
    };
  }

  @Post('access')
  @AuthenticatedRoute()
  async recordAccess(
    @CurrentActor() actor: AuthenticatedActor,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    const accessKey = actor.sessionId ?? idempotencyKey;
    if (!accessKey || accessKey.length > 160)
      throw new BadRequestException('Não foi possível identificar esta sessão de acesso');
    const id = accessEventId(`${actor.organizationId}:${actor.userId}:${accessKey}`);
    const now = new Date();
    await this.prisma.$transaction(async (transaction) => {
      const recorded = await transaction.activityEvent.createMany({
        data: [
          {
            id,
            organizationId: actor.organizationId,
            actorUserId: actor.userId,
            type: 'SYSTEM_ACCESS',
            subjectType: 'user',
            subjectId: actor.userId,
            summary: 'Acesso autenticado ao sistema',
            occurredAt: now,
          },
        ],
        skipDuplicates: true,
      });
      if (recorded.count === 1) {
        await transaction.user.updateMany({
          where: {
            id: actor.userId,
            organizationId: actor.organizationId,
            OR: [{ lastLoginAt: null }, { lastLoginAt: { lt: now } }],
          },
          data: { lastLoginAt: now },
        });
      }
    });
    return { recorded: true };
  }
}
