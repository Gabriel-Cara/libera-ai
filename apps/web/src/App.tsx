import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { api, type User } from '@/lib/api';
import { AuthPage } from '@/pages/AuthPage';
import { HomePage } from '@/pages/HomePage';

export function App() {
  // undefined = ainda consultando a sessão; null = sem sessão.
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    api<User>('/auth/me').then(setUser, () => setUser(null));
  }, []);

  if (user === undefined) return <p className="p-6 text-muted-foreground">Carregando…</p>;

  const guest = (mode: 'login' | 'register') =>
    user ? <Navigate to="/" replace /> : <AuthPage key={mode} mode={mode} onAuthenticated={setUser} />;

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Routes>
        <Route path="/entrar" element={guest('login')} />
        <Route path="/cadastro" element={guest('register')} />
        <Route
          path="/"
          element={user ? <HomePage user={user} onLogout={() => setUser(null)} /> : <Navigate to="/entrar" replace />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </main>
  );
}
