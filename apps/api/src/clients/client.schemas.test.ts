import { describe, expect, it } from 'vitest';
import { createContactSchema, updateContactSchema } from './client.schemas';

describe('schemas de contatos do cliente', () => {
  it('não altera o contato principal quando o PATCH omite isPrimary', () => {
    expect(updateContactSchema.parse({ phone: '0000-0000' })).toEqual({ phone: '0000-0000' });
    expect(updateContactSchema.parse({ isPrimary: false })).toEqual({ isPrimary: false });
    expect(createContactSchema.parse({ name: 'Contato Sintético' }).isPrimary).toBe(false);
  });

  it('distingue campos opcionais omitidos de uma exclusão explícita', () => {
    expect(updateContactSchema.parse({ name: 'Contato renomeado' })).toEqual({
      name: 'Contato renomeado',
    });
    expect(updateContactSchema.parse({ role: null, email: null, phone: null })).toEqual({
      role: null,
      email: null,
      phone: null,
    });
    expect(createContactSchema.safeParse({ name: 'Contato Sintético', email: null }).success).toBe(
      false,
    );
  });
});
