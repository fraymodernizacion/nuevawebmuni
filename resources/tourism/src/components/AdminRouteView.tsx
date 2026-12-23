import { ExternalLink, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AdminPanelModal } from './AdminPanelModal';

export function AdminRouteView() {
  const { adminUser, isAuthenticated, isLoading, logout, navigateToPublic } = useAuth();

  // If already authenticated and authorized, show the full management dashboard
  if (isAuthenticated && adminUser) {
    return (
      <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col font-sans">
        {/* Admin Bar */}
        <header className="bg-slate-950 border-b border-slate-800 px-4 py-3 sticky top-0 z-40">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-emerald-600 flex items-center justify-center text-white font-bold text-sm shadow-xs">
                FT
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display font-black text-sm text-white">
                    Fray Turismo · Panel de Control
                  </span>
                  <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-black px-2 py-0.5 rounded-md border border-emerald-500/30">
                    ADMIN
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 font-medium">
                  Sesión activa: <span className="text-emerald-400 font-bold">{adminUser.email}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={navigateToPublic}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-slate-700 shadow-2xs"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Ver App Pública</span>
              </button>

              <button
                onClick={logout}
                className="px-3 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 hover:text-rose-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-rose-500/30"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Cerrar sesión</span>
              </button>
            </div>
          </div>
        </header>

        {/* Embedded Admin Panel Content */}
        <main className="flex-1 max-w-6xl w-full mx-auto p-3 sm:p-6">
          <AdminPanelModal forceVisibleInRoute={true} />
        </main>
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-12 text-slate-900">
      <h1 className="text-2xl font-bold">Panel de Turismo</h1>
      <p role="status">{isLoading ? 'Cargando sesión…' : 'La sesión municipal necesita permiso de edición de Turismo.'}</p>
      <button type="button" onClick={navigateToPublic} className="min-h-11 text-emerald-800 underline">Volver a la guía</button>
    </main>
  );
}
