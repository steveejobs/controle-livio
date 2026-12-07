import { z } from 'zod';
import { paginationSchema } from '../common/schemas';

export const clientListSchema = paginationSchema.extend({
  state: z.enum(['active', 'archived']).optional(),
});
export type ClientListInput = z.infer<typeof clientListSchema>;

export const createClientSchema = z.object({
  type: z.enum(['PERSON', 'COMPANY']),
  displayName: z.string().trim().min(2).max(200),
  legalName: z.string().trim().max(240).optional(),
  taxId: z.string().trim().max(24).optional(),
  email: z.string().email().max(320).optional(),
  phone: z.string().trim().max(40).optional(),
  source: z.string().trim().max(120).optional(),
  address: z.record(z.string(), z.unknown()).optional(),
  customFields: z.record(z.string(), z.unknown()).optional(),
});

export const updateClientSchema = createClientSchema.partial().extend({
  email: z.union([z.string().email().max(320), z.literal('')]).optional(),
  expectedUpdatedAt: z.string().datetime({ offset: true }).optional(),
});

const contactSchema = z.object({
  name: z.string().trim().min(2).max(200),
  role: z.string().trim().max(120).optional(),
  email: z.string().email().max(320).optional(),
  phone: z.string().trim().max(40).optional(),
  isPrimary: z.boolean(),
});

export const createContactSchema = contactSchema.extend({
  isPrimary: contactSchema.shape.isPrimary.default(false),
});
export const updateContactSchema = contactSchema.partial().extend({
  role: contactSchema.shape.role.nullable(),
  email: contactSchema.shape.email.nullable(),
  phone: contactSchema.shape.phone.nullable(),
});

export type CreateClientInput = z.infer<typeof createClientSchema>;
export type UpdateClientInput = z.infer<typeof updateClientSchema>;
export type CreateContactInput = z.infer<typeof createContactSchema>;
export type UpdateContactInput = z.infer<typeof updateContactSchema>;
