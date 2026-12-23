import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import { api, type User } from '@/lib/api';
import { AuthPage } from '@/pages/AuthPage';
import { QueuePage } from '@/pages/QueuePage';
import { NewRequestPage } from '@/pages/NewRequestPage';
import { RequestDetailPage } from '@/pages/RequestDetailPage';
import { RequestsPage } from '@/pages/RequestsPage';

export function App() {
  // undefined = ainda consultando a sessão; null = sem sessão.
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    api<User>('/auth/me').then(setUser, () => setUser(null));
  }, []);

  if (user === undefined) return <p className="p-6 text-muted-foreground">Carregando…</p>;

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <Routes>
          <Route path="/entrar" element={<AuthPage key="login" mode="login" onAuthenticated={setUser} />} />
          <Route path="/cadastro" element={<AuthPage key="register" mode="register" onAuthenticated={setUser} />} />
          <Route path="*" element={<Navigate to="/entrar" replace />} />
        </Routes>
      </main>
    );
  }

  return (
    <Layout user={user} onLogout={() => setUser(null)}>
      <Routes>
        {user.role === 'CLIENTE' ? (
          <>
            <Route path="/" element={<RequestsPage />} />
            <Route path="/solicitacoes/nova" element={<NewRequestPage />} />
            <Route path="/solicitacoes/:id" element={<RequestDetailPage />} />
          </>
        ) : (
          <>
            <Route path="/" element={<QueuePage />} />
            <Route path="/solicitacoes/:id" element={<RequestDetailPage isAnalyst />} />
          </>
        )}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
