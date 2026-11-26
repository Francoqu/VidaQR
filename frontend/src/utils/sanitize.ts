/**
 * Sanitiza entradas de texto de usuario eliminando etiquetas HTML,
 * caracteres de control y espacios excesivos antes de procesarlas o mostrarlas.
 */
export function sanitizeText(input: string, maxLength = 200): string {
  const withoutTags = input.replace(/<[^>]*>/g, '');
  let clean = '';
  for (let i = 0; i < withoutTags.length; i += 1) {
    const code = withoutTags.charCodeAt(i);
    if (code >= 32 && code !== 127) {
      clean += withoutTags[i];
    }
  }
  return clean.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}
