export const passwordHint = 'La contraseña debe tener mínimo 12 caracteres, una mayúscula, una minúscula y un carácter especial.';

export function passwordError(value: unknown): string {
  if (typeof value !== 'string' || Array.from(value).length < 12 ||
      !/\p{Lu}/u.test(value) || !/\p{Ll}/u.test(value) || !/[\p{P}\p{S}]/u.test(value)) {
    return passwordHint;
  }
  return value.length > 256 ? 'La contraseña debe tener máximo 256 caracteres.' : '';
}
