export const useImageUrl = () => {
  const config = useRuntimeConfig();

  const getBackendBase = (): string => {
    const apiBase = (config.public.apiBase as string) || 'http://localhost:4000/api/v1';
    return apiBase.replace(/\/api\/v1\/?$/, '');
  };

  const formatImageUrl = (url?: string | null): string => {
    if (!url) return '';
    const trimmed = url.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
      return trimmed;
    }

    const backendBase = getBackendBase();

    // Si es una ruta de uploads (relativa o con host antiguo http/localhost), normalizar al backend activo
    const uploadsIdx = trimmed.indexOf('/uploads/');
    if (uploadsIdx !== -1) {
      const relativeUploadPath = trimmed.slice(uploadsIdx);
      return `${backendBase}${relativeUploadPath}`;
    }

    if (trimmed.startsWith('http://') && trimmed.includes('railway.app')) {
      return trimmed.replace(/^http:\/\//i, 'https://');
    }

    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }

    return `${backendBase}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
  };

  return { formatImageUrl, getBackendBase };
};
