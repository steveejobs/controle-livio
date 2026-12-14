import { describe, expect, it } from 'vitest';
import { accessAlertSettingsSchema, createUserSchema, userRolesSchema } from './admin.schemas';

describe('accessAlertSettingsSchema', () => {
  it('accepts unique five-minute times in the organization timezone', () => {
    expect(
      accessAlertSettingsSchema.safeParse({ enabled: true, times: ['08:00', '13:15', '18:30'] })
        .success,
    ).toBe(true);
  });

  it('rejects duplicate times, off-cycle minutes and enabled schedules without a time', () => {
    expect(
      accessAlertSettingsSchema.safeParse({ enabled: true, times: ['09:00', '09:00'] }).success,
    ).toBe(false);
    expect(accessAlertSettingsSchema.safeParse({ enabled: true, times: ['09:02'] }).success).toBe(
      false,
    );
    expect(accessAlertSettingsSchema.safeParse({ enabled: true, times: [] }).success).toBe(false);
  });
});

describe('permissões individuais na criação e edição', () => {
  const invitation = {
    email: 'synthetic@example.test',
    fullName: 'Secretaria QA',
    roleIds: [],
    delivery: 'LINK',
  };
  it('accepts the same explicitly limited operational grants on creation and edit', () => {
    const individualPermissions = ['clients:view', 'calendar:view', 'calendar:create'];
    expect(
      createUserSchema.parse({ ...invitation, individualPermissions }).individualPermissions,
    ).toEqual(individualPermissions);
    expect(
      userRolesSchema.parse({ roleIds: [], individualPermissions }).individualPermissions,
    ).toEqual(individualPermissions);
  });
  it.each(
    [
      [],
      ['users:manage'],
      ['roles:manage'],
      ['payments:approve'],
      ['reports:export'],
      ['calendar:create'],
      ['payments:create'],
      ['clients:view', 'clients:view'],
      ['arbitrary:grant'],
    ].map((value) => [value]),
  )(
    'rejects empty, privileged, duplicate or incomplete individual grants: %j',
    (individualPermissions) => {
      expect(createUserSchema.safeParse({ ...invitation, individualPermissions }).success).toBe(
        false,
      );
      expect(userRolesSchema.safeParse({ roleIds: [], individualPermissions }).success).toBe(false);
    },
  );
  it('allows expenses and payments to be consulted without granting access to receivables', () => {
    expect(
      userRolesSchema.safeParse({ roleIds: [], individualPermissions: ['expenses:view'] }).success,
    ).toBe(true);
    expect(
      userRolesSchema.safeParse({ roleIds: [], individualPermissions: ['payments:view'] }).success,
    ).toBe(true);
  });
  it('never combines individual grants with a shared role or a portal client', () => {
    const id = '11111111-1111-4111-8111-111111111111';
    const individualPermissions = ['calendar:view'];
    expect(userRolesSchema.safeParse({ roleIds: [id], individualPermissions }).success).toBe(false);
    expect(
      createUserSchema.safeParse({ ...invitation, individualPermissions, clientId: id }).success,
    ).toBe(false);
    expect(userRolesSchema.safeParse({ roleIds: [] }).success).toBe(false);
    expect(userRolesSchema.safeParse({ roleIds: [id] }).success).toBe(true);
  });
});
