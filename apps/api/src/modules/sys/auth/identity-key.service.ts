import { Injectable } from '@nestjs/common';
import { createHmac } from 'node:crypto';

export interface IdentityHash {
  version: number;
  hash: string;
}

/**
 * D-053: versioned HMAC-SHA-256 identity keys.
 * Configuration is validated at construction (application startup) and fails
 * closed; there is no fallback secret.
 */
@Injectable()
export class IdentityKeyService {
  private readonly keys: Map<number, Buffer>;
  readonly activeVersion: number;

  constructor() {
    const raw = process.env.AUTH_IDENTITY_KEYS;
    const activeVersion = Number(process.env.AUTH_IDENTITY_KEY_ACTIVE_VERSION);
    if (!raw || !Number.isInteger(activeVersion)) {
      throw new Error(
        'AUTH_IDENTITY_KEYS and AUTH_IDENTITY_KEY_ACTIVE_VERSION are required',
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error('AUTH_IDENTITY_KEYS must be a JSON object of version -> base64 secret');
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('AUTH_IDENTITY_KEYS must be a JSON object of version -> base64 secret');
    }

    const keys = new Map<number, Buffer>();
    for (const [versionText, value] of Object.entries(parsed as Record<string, unknown>)) {
      const version = Number(versionText);
      if (!Number.isInteger(version) || typeof value !== 'string') {
        throw new Error('AUTH_IDENTITY_KEYS entries must be version -> base64 string');
      }
      const secret = Buffer.from(value, 'base64');
      if (secret.length < 32) {
        throw new Error(
          `AUTH_IDENTITY_KEYS version ${version} must contain at least 256 bits`,
        );
      }
      if (process.env.JWT_SECRET && value === process.env.JWT_SECRET) {
        throw new Error('AUTH_IDENTITY_KEYS must not reuse JWT_SECRET');
      }
      keys.set(version, secret);
    }

    if (!keys.has(activeVersion)) {
      throw new Error(
        'AUTH_IDENTITY_KEY_ACTIVE_VERSION is not present in AUTH_IDENTITY_KEYS',
      );
    }

    this.keys = keys;
    this.activeVersion = activeVersion;
  }

  /** Every configured version, so rotation never creates a second budget. */
  candidates(identity: string): IdentityHash[] {
    return [...this.keys.entries()].map(([version, key]) => ({
      version,
      hash: createHmac('sha256', key).update(identity).digest('hex'),
    }));
  }

  active(identity: string): IdentityHash {
    const key = this.keys.get(this.activeVersion);
    if (!key) {
      throw new Error('Active identity key is unavailable');
    }
    return {
      version: this.activeVersion,
      hash: createHmac('sha256', key).update(identity).digest('hex'),
    };
  }
}
