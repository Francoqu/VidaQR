import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useOnboardingState } from '../hooks/useOnboardingState';
import { useFichaStore } from '../store/useFichaStore';
import { Skeleton } from './Skeleton';

export function RedirectorInicial() {
  const navigate = useNavigate();
  const { usuario } = useFichaStore();
  const { loading, targetRoute } = useOnboardingState();

  useEffect(() => {
    if (!usuario) {
      navigate('/ingresar', { replace: true });
      return;
    }
    if (!loading && targetRoute) {
      navigate(targetRoute, { replace: true });
    }
  }, [usuario, loading, targetRoute, navigate]);

  return (
    <div
      role="status"
      aria-label="Preparando tu espacio en VidaQR"
      className="mx-auto flex min-h-screen max-w-[440px] flex-col justify-center gap-3 p-6"
    >
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-12 w-full" />
    </div>
  );
}
