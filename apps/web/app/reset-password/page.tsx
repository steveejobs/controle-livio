'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ProductBrand } from '../../components/product-brand';
import { PasswordField } from '../../components/password-field';
import { createSupabaseBrowserClient } from '../../lib/supabase/client';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [message, setMessage] = useState<{ text: string; error: boolean }>();
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password') ?? '');
    if (password.length < 6) {
      setMessage({ text: 'Use pelo menos 6 caracteres.', error: true });
      setBusy(false);
      return;
    }
    if (password !== String(form.get('confirmation') ?? '')) {
      setMessage({ text: 'As senhas informadas não coincidem.', error: true });
      setBusy(false);
      return;
    }
    const { error } = await createSupabaseBrowserClient().auth.updateUser({ password });
    setMessage({
      text: error
        ? 'Não foi possível alterar a senha. Solicite um novo link.'
        : 'Senha alterada. Abrindo o sistema…',
      error: Boolean(error),
    });
    setBusy(false);
    if (!error) router.push('/');
  }

  return (
    <main className="auth-screen">
      <section className="auth-card" aria-labelledby="reset-title">
        <ProductBrand />
        <header className="auth-heading">
          <h1 id="reset-title">Defina uma nova senha</h1>
          <p>Use pelo menos 6 caracteres.</p>
        </header>
        <form onSubmit={submit}>
          <PasswordField
            id="new-password"
            label="Nova senha"
            name="password"
            autoComplete="new-password"
            minLength={6}
          />
          <PasswordField
            id="new-password-confirmation"
            label="Confirme a nova senha"
            name="confirmation"
            autoComplete="new-password"
            minLength={6}
            visibilityLabel="confirmação da nova senha"
          />
          {message && (
            <div
              className={`notice ${message.error ? 'notice-error' : 'notice-success'}`}
              role={message.error ? 'alert' : 'status'}
            >
              {message.text}
            </div>
          )}
          <button className="primary" disabled={busy}>
            {busy ? 'Salvando...' : 'Salvar nova senha'}
          </button>
        </form>
      </section>
    </main>
  );
}
