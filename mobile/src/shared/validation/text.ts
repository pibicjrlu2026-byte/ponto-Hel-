export const MIN_NAME_LENGTH = 2;

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, "");
}

export function hasValidName(name: string): boolean {
  return name.trim().length >= MIN_NAME_LENGTH;
}

/** Remove espaços das pontas e corta no limite; devolve null se ficar vazio. */
export function trimmedOrNull(text: string, maxLength: number): string | null {
  const value = text.trim().slice(0, maxLength);
  return value || null;
}
