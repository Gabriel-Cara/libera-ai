import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { api, type User } from '@/lib/api';

const navClass = ({ isActive }: { isActive: boolean }) =>
  isActive ? 'font-medium underline underline-offset-4' : 'text-muted-foreground';

export function Layout({ user, onLogout, children }: { user: User; onLogout: () => void; children: ReactNode }) {
  async function logout() {
    await api('/auth/logout', undefined, 'POST');
    onLogout();
  }

  return (
    <>
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 p-4">
          <div className="flex items-center gap-4">
            <Link to="/" className="font-semibold">
              Libera Aí
            </Link>
            {user.role === 'ANALISTA' && (
              <nav className="flex gap-3 text-sm">
                <NavLink to="/" end className={navClass}>
                  Fila
                </NavLink>
                <NavLink to="/indicadores" className={navClass}>
                  Indicadores
                </NavLink>
              </nav>
            )}
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-muted-foreground">{user.name}</span>
            <Button variant="outline" onClick={logout}>
              Sair
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-4 p-4">{children}</main>
    </>
  );
}
