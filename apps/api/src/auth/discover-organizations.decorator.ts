import { SetMetadata } from '@nestjs/common';
import type { RequestWithActor } from '../common/request-with-actor';

export const DISCOVER_ORGANIZATIONS_KEY = 'discover_organizations';

export const DiscoverOrganizations = () => SetMetadata(DISCOVER_ORGANIZATIONS_KEY, true);

export type OrganizationDiscoveryRequest = RequestWithActor & {
  organizationChoices?: Array<{ id: string; name: string }>;
};
