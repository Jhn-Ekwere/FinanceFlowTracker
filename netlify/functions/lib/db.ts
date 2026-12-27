import { MongoClient, type Db, type Collection, ObjectId } from 'mongodb';

export interface UserDoc {
  _id?: ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  emailVerified?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceDoc {
  _id?: ObjectId;
  userId: string;
  state: unknown;
  updatedAt: string;
}

export interface RateLimitDoc {
  _id?: ObjectId;
  key: string;
  attempts: number;
  expiresAt: Date;
}

export type OtpPurpose = 'verify_email' | 'reset_password';

export interface OtpDoc {
  _id?: ObjectId;
  email: string;
  purpose: OtpPurpose;
  codeHash: string;
  attempts: number;
  expiresAt: Date;
  createdAt: string;
}

export interface NotificationDoc {
  _id?: ObjectId;
  userId: string;
  dedupeKey: string;
  type: 'due_soon' | 'due_today' | 'overdue';
  title: string;
  message: string;
  expenseName: string;
  amount: number;
  currency: string;
  dueDate: string;
  read: boolean;
  createdAt: string;
  expiresAt: Date;
}

let cachedClient: MongoClient | null = null;
let cachedDb: Db | null = null;
let indexesEnsured = false;

export async function getDb(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('Missing MONGODB_URI environment variable.');
  }

  if (cachedDb && cachedClient) {
    return cachedDb;
  }

  const client = new MongoClient(uri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 8000,
  });

  await client.connect();
  const dbName = process.env.MONGODB_DB || 'financeflowtracker';
  const db = client.db(dbName);

  cachedClient = client;
  cachedDb = db;

  if (!indexesEnsured) {
    indexesEnsured = true;
    await Promise.all([
      db.collection('users').createIndex({ email: 1 }, { unique: true }),
      db.collection('finance_workspaces').createIndex({ userId: 1 }, { unique: true }),
      db.collection('auth_rate_limits').createIndex({ key: 1 }, { unique: true }),
      db.collection('auth_rate_limits').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      db.collection('auth_otps').createIndex({ email: 1, purpose: 1 }, { unique: true }),
      db.collection('auth_otps').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      db.collection('notifications').createIndex({ userId: 1, dedupeKey: 1 }, { unique: true }),
      db.collection('notifications').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    ]).catch((err) => {
      console.error('Index creation warning:', err);
    });
  }

  return db;
}

export async function getUsersCollection(): Promise<Collection<UserDoc>> {
  const db = await getDb();
  return db.collection<UserDoc>('users');
}

export async function getWorkspacesCollection(): Promise<Collection<WorkspaceDoc>> {
  const db = await getDb();
  return db.collection<WorkspaceDoc>('finance_workspaces');
}

export async function getOtpsCollection(): Promise<Collection<OtpDoc>> {
  const db = await getDb();
  return db.collection<OtpDoc>('auth_otps');
}

export async function getNotificationsCollection(): Promise<Collection<NotificationDoc>> {
  const db = await getDb();
  return db.collection<NotificationDoc>('notifications');
}

export async function checkAndIncrementRateLimit(
  key: string,
  maxAttempts = 10,
  windowMinutes = 15
): Promise<{ allowed: boolean; remaining: number }> {
  const db = await getDb();
  const col = db.collection<RateLimitDoc>('auth_rate_limits');
  const now = new Date();

  const existing = await col.findOne({ key });
  if (existing && existing.expiresAt > now) {
    if (existing.attempts >= maxAttempts) {
      return { allowed: false, remaining: 0 };
    }
    await col.updateOne({ key }, { $inc: { attempts: 1 } });
    return { allowed: true, remaining: Math.max(0, maxAttempts - (existing.attempts + 1)) };
  }

  const expiresAt = new Date(now.getTime() + windowMinutes * 60 * 1000);
  await col.updateOne(
    { key },
    { $set: { key, attempts: 1, expiresAt } },
    { upsert: true }
  );
  return { allowed: true, remaining: maxAttempts - 1 };
}

export async function clearRateLimit(key: string): Promise<void> {
  const db = await getDb();
  await db.collection<RateLimitDoc>('auth_rate_limits').deleteOne({ key });
}
