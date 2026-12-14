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
    try {
      const auth = createSupabaseBrowserClient().auth;
      const { data, error: sessionError } = await auth.getUser();
      if (sessionError || !data.user) {
        setMessage({
          text: 'Não há uma sessão válida para redefinir a senha. Abra o link recebido ou solicite outro.',
          error: true,
        });
        return;
      }
      const { error } = await auth.updateUser({ password });
      setMessage({
        text: error
          ? 'Não foi possível alterar a senha. Solicite um novo link ou confira os requisitos da senha.'
          : 'Senha alterada. Abrindo o sistema…',
        error: Boolean(error),
      });
      if (!error) router.push('/');
    } catch {
      setMessage({
        text: 'O serviço de autenticação está indisponível. Tente novamente.',
        error: true,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-screen">
      <section className="auth-card" aria-labelledby="reset-title">
        <ProductBrand />
        <header className="auth-heading">
          <h1 id="reset-title">Defina uma nova senha</h1>
          <p>
            Abra esta página pelo link de convite ou recuperação recebido. Use pelo menos 6
            caracteres.
          </p>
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
        <div className="auth-actions">
          <button
            type="button"
            className="link-button"
            disabled={busy}
            onClick={() => router.push('/')}
          >
            Voltar para entrar ou solicitar outro link
          </button>
        </div>
      </section>
    </main>
  );
}
