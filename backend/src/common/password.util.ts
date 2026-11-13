import * as crypto from 'crypto';
import * as bcrypt from 'bcrypt';

/**
 * Utility for verifying and hashing passwords compatible with Django's default
 * pbkdf2_sha256 scheme (pbkdf2_sha256$iterations$salt$hash) as well as standard bcrypt.
 */
export class PasswordUtil {
  /**
   * Verify a plaintext password against a stored hashed password.
   */
  static verifyPassword(plainPassword: string, storedHash: string): boolean {
    if (!storedHash || !plainPassword) return false;

    // Django pbkdf2_sha256 format: pbkdf2_sha256$<iterations>$<salt>$<hash>
    if (storedHash.startsWith('pbkdf2_sha256$')) {
      const parts = storedHash.split('$');
      if (parts.length !== 4) return false;

      const iterations = parseInt(parts[1], 10);
      const salt = parts[2];
      const expectedHash = parts[3];

      const derivedKey = crypto.pbkdf2Sync(
        plainPassword,
        salt,
        iterations,
        32,
        'sha256',
      );
      const computedHash = derivedKey.toString('base64');
      const bufA = Buffer.from(computedHash, 'utf8');
      const bufB = Buffer.from(expectedHash, 'utf8');
      if (bufA.length !== bufB.length) return false;
      return crypto.timingSafeEqual(bufA, bufB);
    }

    // Bcrypt format: $2a$, $2b$, or $2y$
    if (storedHash.startsWith('$2')) {
      return bcrypt.compareSync(plainPassword, storedHash);
    }

    // Plaintext fallback (not recommended for production, but prevents locked accounts during dev)
    return plainPassword === storedHash;
  }

  /**
   * Hash a password using Django's default pbkdf2_sha256 format for 100% interoperability.
   */
  static hashPassword(plainPassword: string): string {
    const iterations = 720000;
    const salt = crypto.randomBytes(16).toString('base64').replace(/=/g, '');
    const derivedKey = crypto.pbkdf2Sync(
      plainPassword,
      salt,
      iterations,
      32,
      'sha256',
    );
    return `pbkdf2_sha256$${iterations}$${salt}$${derivedKey.toString('base64')}`;
  }
}
