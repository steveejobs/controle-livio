import { SetMetadata } from '@nestjs/common';
import type { RequestWithActor } from '../common/request-with-actor';

export const DISCOVER_ORGANIZATIONS_KEY = 'discover_organizations';

export const DiscoverOrganizations = () => SetMetadata(DISCOVER_ORGANIZATIONS_KEY, true);

export type AuthenticatedSessionSummary = {
  fullName: string | null;
  email: string;
  organizationName: string;
  organizationSlug: string;
};

export type OrganizationDiscoveryRequest = RequestWithActor & {
  organizationChoices?: Array<{ id: string; name: string }>;
  authenticatedSessionSummary?: AuthenticatedSessionSummary;
};
