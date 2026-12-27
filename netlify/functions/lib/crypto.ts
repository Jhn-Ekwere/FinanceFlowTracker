import crypto from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;

export interface EncryptedPayload {
  __encrypted: true;
  v: 1;
  iv: string;
  tag: string;
  data: string;
}

function deriveKey(): Buffer {
  const raw = process.env.DATA_ENCRYPTION_KEY || process.env.JWT_SECRET;
  if (!raw || raw.length < 16) {
    throw new Error('Missing DATA_ENCRYPTION_KEY (or JWT_SECRET) for data encryption.');
  }
  return crypto.createHash('sha256').update(`nairaflow-aes256:${raw}`).digest();
}

export function encryptJson(value: unknown): EncryptedPayload {
  const key = deriveKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const plaintext = JSON.stringify(value);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return {
    __encrypted: true,
    v: 1,
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: encrypted.toString('base64'),
  };
}

export function isEncryptedPayload(value: unknown): value is EncryptedPayload {
  return (
    Boolean(value) &&
    typeof value === 'object' &&
    (value as EncryptedPayload).__encrypted === true &&
    typeof (value as EncryptedPayload).iv === 'string' &&
    typeof (value as EncryptedPayload).tag === 'string' &&
    typeof (value as EncryptedPayload).data === 'string'
  );
}

export function decryptJson<T = unknown>(payload: unknown): T | null {
  if (!payload) return null;
  // Backward compatibility for any legacy unencrypted documents
  if (!isEncryptedPayload(payload)) {
    return payload as T;
  }

  const key = deriveKey();
  const iv = Buffer.from(payload.iv, 'base64');
  const tag = Buffer.from(payload.tag, 'base64');
  const data = Buffer.from(payload.data, 'base64');

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);

  const decrypted = Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  return JSON.parse(decrypted) as T;
}
