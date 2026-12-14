import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

// Only disposable fixture runners may call this function. All fixture writes are
// confined to one transaction that must roll back, including on success.
export async function verifyPushRecipientAuthorization({
  database,
  recipientScope,
  primary,
  foreign,
  report,
  save,
}) {
  assert.notEqual(primary.organizationId, foreign.organizationId);
  assert.notEqual(primary.userId, foreign.userId);
  const fixtureIds = [randomUUID(), randomUUID()];
  const rollback = new Error('intentional-push-fixture-rollback');
  async function record(name, run) {
    const row = { name, status: 'FAIL' };
    report.cases.push(row);
    save();
    await run();
    row.status = 'PASS';
    save();
  }

  try {
    await database.$transaction(
      async (tx) => {
        const membership = await tx.organizationMember.findFirstOrThrow({
          where: { ...primary, status: 'ACTIVE' },
          select: { id: true },
        });
        const grant = await tx.permission.findFirstOrThrow({
          where: {
            organizationId: primary.organizationId,
            resource: 'notifications',
            action: 'update',
          },
          select: { id: true },
        });
        await tx.webPushSubscription.createMany({
          data: [primary, foreign].map((owner, index) => ({
            ...owner,
            id: fixtureIds[index],
            endpoint: 'https://example.invalid/qa-push/' + fixtureIds[index],
            p256dh: 'synthetic_fixture_public_key',
            auth: 'synthetic_fixture_auth',
          })),
        });
        const userIds = [primary.userId, foreign.userId];
        const select = async (organizationId) =>
          (
            await tx.webPushSubscription.findMany({
              where: { AND: [recipientScope(organizationId, userIds), { id: { in: fixtureIds } }] },
              select: { id: true },
              orderBy: { id: 'asc' },
            })
          ).map(({ id }) => id);
        const primaryAllowed = () => select(primary.organizationId);
        await record('tenant-primary-positive-control', async () => {
          assert.deepEqual(await primaryAllowed(), [fixtureIds[0]]);
        });
        await record('tenant-foreign-positive-control', async () => {
          assert.deepEqual(await select(foreign.organizationId), [fixtureIds[1]]);
        });
        await record('suspended-membership-excludes-existing-device', async () => {
          assert.equal(
            await tx.$executeRaw`UPDATE public.organization_members SET status='SUSPENDED' WHERE id=${membership.id}::uuid AND organization_id=${primary.organizationId}::uuid`,
            1,
          );
          assert.deepEqual(await primaryAllowed(), []);
        });
        await record('reactivated-membership-restores-authorized-device', async () => {
          assert.equal(
            await tx.$executeRaw`UPDATE public.organization_members SET status='ACTIVE' WHERE id=${membership.id}::uuid AND organization_id=${primary.organizationId}::uuid`,
            1,
          );
          assert.deepEqual(await primaryAllowed(), [fixtureIds[0]]);
        });
        await record('revoked-permission-excludes-existing-device', async () => {
          const denied = 'qa-denied-' + randomUUID().slice(0, 20);
          assert.equal(
            await tx.$executeRaw`UPDATE public.permissions SET action=${denied} WHERE id=${grant.id}::uuid AND organization_id=${primary.organizationId}::uuid`,
            1,
          );
          assert.deepEqual(await primaryAllowed(), []);
        });
        await record('restored-permission-restores-authorized-device', async () => {
          assert.equal(
            await tx.$executeRaw`UPDATE public.permissions SET action='update' WHERE id=${grant.id}::uuid AND organization_id=${primary.organizationId}::uuid`,
            1,
          );
          assert.deepEqual(await primaryAllowed(), [fixtureIds[0]]);
        });
        await record('archived-organization-excludes-existing-device', async () => {
          assert.equal(
            await tx.$executeRaw`UPDATE public.organizations SET status='ARCHIVED' WHERE id=${primary.organizationId}::uuid AND status='ACTIVE'`,
            1,
          );
          assert.deepEqual(await primaryAllowed(), []);
          assert.deepEqual(await select(foreign.organizationId), [fixtureIds[1]]);
        });
        throw rollback;
      },
      { maxWait: 5_000, timeout: 20_000 },
    );
    assert.fail('Fixture transaction unexpectedly committed');
  } catch (error) {
    if (error !== rollback) throw error;
  }

  await record('fixture-rollback-confirmed', async () => {
    assert.equal(
      await database.webPushSubscription.count({ where: { id: { in: fixtureIds } } }),
      0,
    );
    assert.equal(
      await database.organization.count({
        where: { id: primary.organizationId, status: 'ACTIVE' },
      }),
      1,
    );
    assert.equal(
      await database.organizationMember.count({ where: { ...primary, status: 'ACTIVE' } }),
      1,
    );
    assert.equal(
      await database.permission.count({
        where: {
          organizationId: primary.organizationId,
          resource: 'notifications',
          action: 'update',
        },
      }),
      1,
    );
  });
  report.status = 'PASS';
  report.rollbackVerified = true;
  save();
}
