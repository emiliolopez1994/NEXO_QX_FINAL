export async function apiFetch(path: string, options: RequestInit = {}) {
  const timer = AbortSignal.timeout(12000);
  const signal = options.signal ? AbortSignal.any([timer, options.signal]) : timer;
  try {
    const response = await fetch('/api/v1' + path, {...options, signal, credentials:'same-origin'});
    if (response.status === 401 && !path.startsWith('/auth/')) location.replace('/login');
    return response;
  } catch (error) {
    if (timer.aborted) throw Error('La solicitud tardó demasiado. Actualiza los datos antes de reintentar.');
    if (options.signal?.aborted) throw error;
    throw Error('No se pudo conectar con Nexo QX. Revisa tu conexión.');
  }
}
