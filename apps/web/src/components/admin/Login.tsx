// Admin login (research R5): Supabase email + password.
import { useEffect, useState } from 'preact/hooks';
import { browserDb } from '../../lib/supabase-browser';
import { withBase } from '../../lib/base';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    browserDb()
      .auth.getSession()
      .then(({ data }) => {
        if (data.session) location.replace(withBase('/admin'));
      });
  }, []);

  const submit = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = await browserDb().auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (err) {
      setError('登入失敗：Email 或密碼不正確。');
      return;
    }
    location.assign(withBase('/admin'));
  };

  return (
    <form class="card form-grid max-w-md" onSubmit={submit}>
      <label class="field">
        Email
        <input type="email" autoComplete="username" required value={email} onInput={(e) => setEmail((e.target as HTMLInputElement).value)} />
      </label>
      <label class="field">
        密碼
        <input
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onInput={(e) => setPassword((e.target as HTMLInputElement).value)}
        />
      </label>
      {error && (
        <p role="alert" class="notice notice-error">
          {error}
        </p>
      )}
      <button type="submit" class="btn-primary" disabled={busy}>
        {busy ? '登入中…' : '登入'}
      </button>
    </form>
  );
}
