let globalForceError = false;

export function setGlobalForceServiceError(force: boolean): void {
  globalForceError = force;
}

export function getGlobalForceServiceError(): boolean {
  return globalForceError;
}

/**
 * Simula latencia de red entre 300 y 800 ms y permite forzar errores
 * para probar estados de carga y error en cualquier pantalla.
 */
export async function simulateNetwork(
  options?: { minMs?: number; maxMs?: number; forceError?: boolean; errorMessage?: string }
): Promise<void> {
  const min = options?.minMs ?? 300;
  const max = options?.maxMs ?? 800;
  const ms = Math.floor(Math.random() * (max - min + 1)) + min;

  await new Promise((resolve) => setTimeout(resolve, ms));

  if (options?.forceError || globalForceError) {
    throw new Error(
      options?.errorMessage ??
        'Error simulado de conexión. Verifica tu red e intenta nuevamente.'
    );
  }
}
