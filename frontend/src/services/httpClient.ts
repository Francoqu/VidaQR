export const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1';

export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true';

export class HttpError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly retryAfterSec?: number;

  constructor(
    status: number,
    code: string,
    message: string,
    retryAfterSec?: number
  ) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.retryAfterSec = retryAfterSec;
  }
}

let refreshPromise: Promise<boolean> | null = null;

async function tryRefreshSession(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refrescar`, {
        method: 'POST',
        credentials: 'include',
      });
      return res.ok;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAutoRefresh?: boolean } = {}
): Promise<T> {
  const { skipAutoRefresh, headers, ...rest } = options;
  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;

  let res: Response;
  try {
    res = await fetch(url, {
      ...rest,
      credentials: 'include',
      headers: {
        ...(rest.body && !(rest.body instanceof FormData)
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...headers,
      },
    });
  } catch {
    throw new HttpError(
      0,
      'NETWORK_ERROR',
      'Sin conexión. Revisa tu internet e intenta nuevamente.'
    );
  }

  // Refresh automático ante 401
  if (
    res.status === 401 &&
    !skipAutoRefresh &&
    !path.includes('/auth/refrescar') &&
    !path.includes('/auth/ingresar')
  ) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      return apiRequest<T>(path, { ...options, skipAutoRefresh: true });
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  let payload: Record<string, unknown> | null = null;
  const contentType = res.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    payload = (await res.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
  }

  if (!res.ok) {
    const retryAfter = res.headers.get('retry-after');
    const retrySec = retryAfter ? Number(retryAfter) : undefined;
    const code =
      typeof payload?.code === 'string'
        ? payload.code
        : res.status === 429
          ? 'RATE_LIMIT_EXCEEDED'
          : res.status >= 500
            ? 'SERVER_ERROR'
            : 'HTTP_ERROR';

    let message =
      typeof payload?.message === 'string'
        ? payload.message
        : 'No pudimos completar la solicitud.';

    if (res.status === 429 && !payload?.message) {
      message = retrySec
        ? `Demasiadas solicitudes. Intenta nuevamente en ${retrySec} segundos.`
        : 'Demasiadas solicitudes. Espera un momento antes de volver a intentar.';
    } else if (res.status >= 500 && !payload?.message) {
      message =
        'El servidor no pudo responder en este momento. Intenta nuevamente.';
    }

    throw new HttpError(res.status, code, message, retrySec);
  }

  return (payload ?? undefined) as T;
}
