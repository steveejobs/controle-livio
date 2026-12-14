import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TeamManagement } from './team-management';

describe('Resumo de acessos', () => {
  it('aguarda as configurações do escritório antes de exibir e salvar horários', () => {
    const html = renderToStaticMarkup(<TeamManagement permissions={[]} isAdministrator />);

    expect(html).toContain('Carregando os horários de resumo');
    expect(html).not.toContain('type="time"');
    expect(html).not.toContain('Fuso horário:');
    expect(html).toMatch(/<button[^>]*\bdisabled=""[^>]*>Salvar horários<\/button>/);
  });
});
