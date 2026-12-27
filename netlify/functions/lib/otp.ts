import crypto from 'node:crypto';
import { getOtpsCollection, type OtpPurpose } from './db';

const OTP_TTL_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 5;

function hashOtp(email: string, purpose: OtpPurpose, code: string): string {
  const secret = process.env.JWT_SECRET || 'otp-secret';
  return crypto
    .createHmac('sha256', secret)
    .update(`${email.toLowerCase()}:${purpose}:${code}`)
    .digest('hex');
}

export async function createOtp(email: string, purpose: OtpPurpose): Promise<string> {
  const normalizedEmail = email.trim().toLowerCase();
  const code = String(crypto.randomInt(100000, 1000000));
  const codeHash = hashOtp(normalizedEmail, purpose, code);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + OTP_TTL_MINUTES * 60 * 1000);

  const otps = await getOtpsCollection();
  await otps.updateOne(
    { email: normalizedEmail, purpose },
    {
      $set: {
        email: normalizedEmail,
        purpose,
        codeHash,
        attempts: 0,
        expiresAt,
        createdAt: now.toISOString(),
      },
    },
    { upsert: true }
  );

  return code;
}

export async function verifyAndConsumeOtp(
  email: string,
  purpose: OtpPurpose,
  code: string
): Promise<{ valid: boolean; reason?: string }> {
  const normalizedEmail = email.trim().toLowerCase();
  const cleanCode = code.trim();

  if (!/^\d{6}$/.test(cleanCode)) {
    return { valid: false, reason: 'Please enter the 6-digit verification code.' };
  }

  const otps = await getOtpsCollection();
  const record = await otps.findOne({ email: normalizedEmail, purpose });

  if (!record) {
    return { valid: false, reason: 'Verification code not found or expired. Please request a new one.' };
  }

  if (record.expiresAt <= new Date()) {
    await otps.deleteOne({ _id: record._id });
    return { valid: false, reason: 'Verification code has expired. Please request a new one.' };
  }

  if (record.attempts >= MAX_OTP_ATTEMPTS) {
    await otps.deleteOne({ _id: record._id });
    return { valid: false, reason: 'Too many invalid attempts. Please request a new code.' };
  }

  const expectedHash = hashOtp(normalizedEmail, purpose, cleanCode);
  const a = Buffer.from(record.codeHash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  const matches = a.length === b.length && crypto.timingSafeEqual(a, b);

  if (!matches) {
    await otps.updateOne({ _id: record._id }, { $inc: { attempts: 1 } });
    return { valid: false, reason: 'Invalid verification code. Please check and try again.' };
  }

  await otps.deleteOne({ _id: record._id });
  return { valid: true };
}
