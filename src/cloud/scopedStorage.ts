/** User-owned browser fallback. Never reuse the same keys between accounts. */
export function userStorageKey(userId: string, key: string): string {
  if (!/^[0-9a-f-]{36}$/i.test(userId)) throw new Error('Identificador de conta inválido');
  return `ficha_user_${userId}_${key}`;
}
