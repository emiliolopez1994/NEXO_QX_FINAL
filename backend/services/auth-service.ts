import {createHash, scryptSync, timingSafeEqual} from 'node:crypto';
import bcrypt from 'bcryptjs';

const prefix = 'bcrypt-sha256:';
// Prehash to avoid bcrypt's 72-byte input limit with long or Unicode passwords.
const bcryptInput = (password: string) => createHash('sha256').update(password).digest('base64');
export const needsRehash = (hash: string) => !hash.startsWith(prefix);
export const hashPassword = (password: string) => prefix + bcrypt.hashSync(bcryptInput(password), 12);

export function verifyPassword(password: string, hash: string) {
  try {
    if (!needsRehash(hash)) return bcrypt.compareSync(bcryptInput(password), hash.slice(prefix.length));
    const [salt, key] = hash.split(':');
    const expected = Buffer.from(key, 'hex');
    const actual = scryptSync(password, salt, 64);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}
