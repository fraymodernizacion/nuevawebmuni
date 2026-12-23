import { useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { tourismUrl } from '../utils/tourismUrl';

export function AdminLoginModal() {
  const { isLoginModalOpen, setIsLoginModalOpen } = useAuth();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (isLoginModalOpen) dialog.current?.showModal();
    else dialog.current?.close();
  }, [isLoginModalOpen]);

  return (
    <dialog ref={dialog} aria-labelledby="tourism-login-title" onClose={() => setIsLoginModalOpen(false)} className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-white p-6 shadow-xl backdrop:bg-slate-950/60">
      <h2 id="tourism-login-title" className="text-lg font-bold">Acceso de Prensa</h2>
      <p className="mt-2 text-sm text-slate-600">Ingresá con tu cuenta municipal para editar la guía.</p>
      <a href={tourismUrl('admin')} className="mt-5 flex min-h-11 items-center justify-center rounded-xl bg-emerald-700 px-4 font-semibold text-white">Ingresar al panel</a>
      <button type="button" className="mt-2 min-h-11 w-full text-sm font-semibold" onClick={() => setIsLoginModalOpen(false)}>Cerrar</button>
    </dialog>
  );
}
