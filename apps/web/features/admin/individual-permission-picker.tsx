'use client';

import {
  individualPermissionCodes,
  individualPermissionGroups,
  missingIndividualPermissions,
  type PermissionCode,
} from '@livio/shared';

type PermissionSource = {
  permissions?: Array<{ permission: { resource: string; action: string } }>;
};

export function individualCodesFromRoles(roles: readonly PermissionSource[]): PermissionCode[] {
  const available = new Set(
    roles.flatMap((role) =>
      (role.permissions ?? []).map(
        ({ permission }) => permission.resource + ':' + permission.action,
      ),
    ),
  );
  return individualPermissionCodes.filter((code) => available.has(code));
}

export function IndividualPermissionPicker({
  value,
  onChange,
  disabled,
}: {
  value: readonly PermissionCode[];
  onChange: (codes: PermissionCode[]) => void;
  disabled: boolean;
}) {
  const selected = new Set(value);
  const missing = missingIndividualPermissions(value);
  const label = (code: string) => {
    for (const group of individualPermissionGroups) {
      for (const [action, name] of group.actions) {
        if (code === group.resource + ':' + action) return group.area + ' · ' + name;
      }
    }
    return code;
  };
  return (
    <fieldset className="service-selection form-wide individual-permissions" disabled={disabled}>
      <legend>Permissões individuais do profissional</legend>
      <p className="section-note">
        Marque apenas o que esta pessoa pode fazer. A seleção substitui o perfil padrão e não altera
        os demais funcionários.
      </p>
      <div className="inline-control">
        <strong>{value.length} permissões selecionadas</strong>
        <button type="button" className="table-action" onClick={() => onChange([])}>
          Limpar seleção
        </button>
      </div>
      {missing.length > 0 && (
        <div className="notice notice-error">
          <strong>Consultas necessárias para as ações escolhidas</strong>
          <p>
            {missing.map(label).join('; ')}. Adicione as consultas ou retire as ações
            correspondentes.
          </p>
          <button
            type="button"
            className="secondary"
            onClick={() => onChange([...new Set([...value, ...missing])])}
          >
            Incluir consultas necessárias
          </button>
        </div>
      )}
      {selected.has('reports:view') && (
        <p className="section-note">
          Relatórios permitem consultar valores financeiros, inclusive sem acesso ao módulo de
          Recebíveis.
        </p>
      )}
      <div className="individual-permission-grid">
        {individualPermissionGroups.map((group) => (
          <fieldset key={group.resource} className="individual-permission-area">
            <legend>{group.area}</legend>
            {group.actions.map(([action, name]) => {
              const code = (group.resource + ':' + action) as PermissionCode;
              return (
                <label className="checkbox-label" key={code}>
                  <input
                    type="checkbox"
                    aria-label={group.area + ' · ' + name}
                    checked={selected.has(code)}
                    onChange={(event) =>
                      onChange(
                        event.target.checked
                          ? [...value, code]
                          : value.filter((item) => item !== code),
                      )
                    }
                  />
                  {name}
                </label>
              );
            })}
          </fieldset>
        ))}
      </div>
      <p className="section-note">
        A confirmação de um comprovante exige também autorização para registrar o pagamento ou
        quitar a despesa.
      </p>
      <p className="section-note">
        Gerenciar usuários e permissões, configurações do escritório, modelos, auditoria, estornos,
        decisões de correção de pagamentos e exportação de relatórios continuam reservados ao
        administrador.
      </p>
    </fieldset>
  );
}
