import { expect, test } from '@playwright/test';

test('atribui pipeline em uma requisição, consulta partes e confirma o arquivamento', async ({
  page,
}) => {
  const stage = { id: 'stage-qa', name: 'Em andamento', position: 0 };
  const pipeline = { id: 'pipeline-qa', kind: 'LEGAL', name: 'Jurídico QA', stages: [stage] };
  const existingPipeline = { ...pipeline, id: 'old-pipeline-qa', name: 'Jurídico anterior' };
  const matter = {
    id: 'matter-qa',
    title: 'Processo sintético QA',
    reference: 'QA-001',
    client: { id: 'client-qa', displayName: 'Cliente fictício QA' },
    pipeline: existingPipeline,
    currentStage: undefined as typeof stage | undefined,
    status: 'ACTIVE',
    priority: 'HIGH',
  };
  const changes: Array<{ path: string; method: string; payload?: Record<string, unknown> }> = [];
  const parties: Array<{ id: string; name: string; partyRole: string; side?: string }> = [];
  let archived = false;
  await page.route('**/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const method = request.method();
    let body: unknown;
    switch (`${method} ${path}`) {
      case 'GET /v1/auth/me':
        body = {
          user: {
            id: 'qa-matter',
            email: 'qa-matter@example.test',
            permissions: ['matters:view', 'matters:update', 'matters:delete', 'pipelines:view'],
          },
          organization: { name: 'Organização QA' },
        };
        break;
      case 'POST /v1/audit-logs/module-views':
        body = { recorded: true };
        break;
      case 'GET /v1/pipelines':
        body = [pipeline];
        break;
      case 'GET /v1/matters':
        body = { items: archived ? [] : [matter], total: archived ? 0 : 1 };
        break;
      case 'PATCH /v1/matters/matter-qa':
        changes.push({ path, method, payload: request.postDataJSON() });
        matter.pipeline = pipeline;
        matter.currentStage = stage;
        body = matter;
        break;
      case 'GET /v1/matters/matter-qa/timeline':
        body = { matter, entries: [] };
        break;
      case 'GET /v1/matters/matter-qa':
        body = { ...matter, parties };
        break;
      case 'POST /v1/matters/matter-qa/parties': {
        const payload = request.postDataJSON() as Omit<(typeof parties)[number], 'id'>;
        changes.push({ path, method, payload });
        const party = { id: 'party-qa', ...payload };
        parties.push(party);
        body = party;
        break;
      }
      case 'DELETE /v1/matters/matter-qa':
        changes.push({ path, method });
        archived = true;
        await route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
        return;
      default:
        throw new Error(`Requisição inesperada em simulação: ${method} ${path}`);
    }
    await route.fulfill({
      status: 200,
      headers: { 'access-control-allow-origin': '*' },
      json: body,
    });
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Processos', exact: true })).toBeVisible();
  await page
    .getByRole('combobox', { name: 'Pipeline de Processo sintético QA' })
    .selectOption(pipeline.id);
  await expect(page.getByText('Processo movido para Jurídico QA.')).toBeVisible();
  expect(changes).toEqual([
    { method: 'PATCH', path: '/v1/matters/matter-qa', payload: { pipelineId: pipeline.id } },
  ]);

  await page.getByRole('button', { name: 'Ver acompanhamento' }).click();
  await page.getByRole('button', { name: 'Partes do processo' }).click();
  await expect(page.getByText('Nenhuma parte cadastrada.')).toBeVisible();
  await page.getByLabel('Nome da parte').fill('Parte fictícia QA');
  await page.getByLabel('Papel no processo').fill('Requerente');
  await page.getByLabel('Polo', { exact: true }).fill('Ativo');
  await page.getByRole('button', { name: 'Adicionar parte' }).click();
  await expect(page.getByText('Parte fictícia QA')).toBeVisible();
  await expect(page.getByText('Parte adicionada.')).toBeVisible();

  page.once('dialog', (dialog) => dialog.dismiss());
  await page.getByRole('button', { name: 'Arquivar processo' }).click();
  expect(archived).toBe(false);
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Arquivar processo' }).click();
  await expect(page.getByText('Processo arquivado.')).toBeVisible();
  await expect(page.getByText(matter.title, { exact: true })).toHaveCount(0);
  expect(changes).toHaveLength(3);
});
