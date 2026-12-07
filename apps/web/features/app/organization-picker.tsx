'use client';

import type { FormEvent } from 'react';
import { ProductBrand } from '../../components/product-brand';
import type { ApiError } from '../../lib/api';
import { Notice } from '../shared/crm-ui';

export type OrganizationChoice = { id: string; name: string };

export function OrganizationPicker({
  organizations,
  onChoose,
  onLogout,
  error,
}: {
  organizations: OrganizationChoice[];
  onChoose: (id: string) => void;
  onLogout: () => void;
  error?: ApiError;
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const id = new FormData(event.currentTarget).get('organization');
    if (typeof id === 'string' && organizations.some((item) => item.id === id)) onChoose(id);
  };

  return (
    <main className="auth-screen">
      <section className="auth-card" aria-labelledby="organization-title">
        <ProductBrand />
        <header className="auth-heading">
          <h1 id="organization-title">Escolha a organização</h1>
        </header>
        <form onSubmit={submit}>
          <label>
            Organização
            <select name="organization" defaultValue="" required>
              <option value="" disabled>
                Selecione uma organização
              </option>
              {organizations.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <Notice error={error} />
          <button className="primary">Continuar</button>
          <button className="secondary" type="button" onClick={onLogout}>
            Sair
          </button>
        </form>
      </section>
    </main>
  );
}
