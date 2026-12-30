import { Injectable } from '@nestjs/common';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const DOMAIN = Buffer.from('neoprism.hr.refresh.successor.v1\0', 'ascii');
const CREDENTIAL_LENGTH = 32;
const MAX_KEY_VERSION = 2_147_483_647;

type SuccessorContext = {
  tenantId: string;
  userId: string;
  familyId: string;
  predecessorId: string;
  successorId: string;
};

export function decodeRefreshCredential(encoded: string): Buffer | null {
  if (!/^[A-Za-z0-9_-]{43}$/.test(encoded)) return null;
  const bytes = Buffer.from(encoded, 'base64url');
  return bytes.length === CREDENTIAL_LENGTH && bytes.toString('base64url') === encoded
    ? bytes
    : null;
}

/** Existing session rows hash the canonical wire representation. */
export function hashRefreshCredential(credential: string): string {
  return createHash('sha256').update(credential).digest('hex');
}

export function hashMatchesCredential(hash: string, credential: string): boolean {
  if (hash.length !== 64 || !/^[a-f0-9]{64}$/.test(hash)) return false;
  return timingSafeEqual(
    Buffer.from(hash, 'hex'),
    Buffer.from(hashRefreshCredential(credential), 'hex'),
  );
}

function validVersion(version: unknown): version is number {
  return typeof version === 'number'
    && Number.isInteger(version)
    && version > 0
    && version <= MAX_KEY_VERSION;
}

function authenticationSecrets(): Buffer[] {
  const keys: Buffer[] = [];
  for (const secret of [process.env.JWT_SECRET, process.env.IP_HASH_SECRET]) {
    if (!secret) continue;
    // JWT and IP hashing consume UTF-8 today. Also reject the decoded bytes
    // when a base64 value was used to provision either configuration.
    keys.push(Buffer.from(secret, 'utf8'));
    keys.push(Buffer.from(secret, 'base64'));
  }
  const identityKeys: unknown = JSON.parse(process.env.AUTH_IDENTITY_KEYS ?? '{}');
  if (identityKeys && typeof identityKeys === 'object') {
    for (const secret of Object.values(identityKeys)) {
      if (typeof secret === 'string') keys.push(Buffer.from(secret, 'base64'));
    }
  }
  return keys;
}

@Injectable()
export class RefreshSuccessorKeyService {
  private readonly keys = new Map<number, Buffer>();
  readonly activeVersion: number;

  constructor() {
    const active = process.env.AUTH_REFRESH_SUCCESSOR_KEY_ACTIVE_VERSION ?? '';
    const activeVersion = Number(active);
    if (!validVersion(activeVersion) || String(activeVersion) !== active) {
      throw new Error('AUTH_REFRESH_SUCCESSOR_KEY_ACTIVE_VERSION must be a positive signed 32-bit integer');
    }

    let ring: unknown;
    try {
      ring = JSON.parse(process.env.AUTH_REFRESH_SUCCESSOR_KEYS ?? '');
    } catch {
      throw new Error('AUTH_REFRESH_SUCCESSOR_KEYS must be a JSON array of [version, base64 key] entries');
    }
    if (!Array.isArray(ring) || ring.length === 0) {
      throw new Error('AUTH_REFRESH_SUCCESSOR_KEYS must be a nonempty array of [version, base64 key] entries');
    }

    let otherSecrets: Buffer[];
    try {
      otherSecrets = authenticationSecrets();
    } catch {
      throw new Error('AUTH_IDENTITY_KEYS must be valid JSON to validate refresh key separation');
    }
    for (const entry of ring) {
      if (!Array.isArray(entry) || entry.length !== 2 || !validVersion(entry[0])
          || typeof entry[1] !== 'string') {
        throw new Error('AUTH_REFRESH_SUCCESSOR_KEYS entries must be [positive version, base64 key]');
      }
      const [version, encoded] = entry as [number, string];
      if (this.keys.has(version)) {
        throw new Error('AUTH_REFRESH_SUCCESSOR_KEYS must contain distinct versions');
      }
      const key = Buffer.from(encoded, 'base64');
      if (key.length !== CREDENTIAL_LENGTH || key.toString('base64') !== encoded) {
        throw new Error('AUTH_REFRESH_SUCCESSOR_KEYS must use canonical base64 encoding of 256-bit keys');
      }
      if ([...otherSecrets, ...this.keys.values()].some((known) => known.equals(key))) {
        throw new Error('AUTH_REFRESH_SUCCESSOR_KEYS must use distinct, dedicated keys');
      }
      this.keys.set(version, key);
    }
    if (!this.keys.has(activeVersion)) {
      throw new Error('AUTH_REFRESH_SUCCESSOR_KEY_ACTIVE_VERSION is not present in AUTH_REFRESH_SUCCESSOR_KEYS');
    }
    this.activeVersion = activeVersion;
  }

  derive(version: number, context: SuccessorContext, predecessor: Buffer): string | null {
    const key = this.keys.get(version);
    if (!key) return null;

    const versionBytes = Buffer.alloc(4);
    versionBytes.writeUInt32BE(version);
    const hmac = createHmac('sha256', key).update(DOMAIN).update(versionBytes);
    for (const id of [context.tenantId, context.userId, context.familyId, context.predecessorId, context.successorId]) {
      // All context IDs are PostgreSQL UUIDs (or a new randomUUID()).
      hmac.update(Buffer.from(id.replaceAll('-', ''), 'hex'));
    }
    return hmac.update(predecessor).digest('base64url');
  }
}
