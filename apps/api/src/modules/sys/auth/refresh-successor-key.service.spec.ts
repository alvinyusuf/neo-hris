import {
  decodeRefreshCredential,
  hashMatchesCredential,
  hashRefreshCredential,
  RefreshSuccessorKeyService,
} from './refresh-successor-key.service';

const versionOneKey = Buffer.from(Array.from({ length: 32 }, (_, i) => i)).toString('base64');
const versionTwoKey = Buffer.alloc(32, 125).toString('base64');
const predecessor = Buffer.from(Array.from({ length: 32 }, (_, i) => i + 32));
const expected = 'o8uyJmUBf0j2iPImn3xiz7918fBe2D0WpkeZZNG2byI';
const context = {
  tenantId: '00000000-0000-0000-0000-000000000001',
  userId: '00000000-0000-0000-0000-000000000002',
  familyId: '00000000-0000-0000-0000-000000000003',
  predecessorId: '00000000-0000-0000-0000-000000000004',
  successorId: '00000000-0000-0000-0000-000000000005',
};

describe('RefreshSuccessorKeyService', () => {
  const originalEnvironment = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnvironment,
      AUTH_REFRESH_SUCCESSOR_KEYS: JSON.stringify([[1, versionOneKey], [2, versionTwoKey]]),
      AUTH_REFRESH_SUCCESSOR_KEY_ACTIVE_VERSION: '1',
      AUTH_IDENTITY_KEYS: '{}',
      JWT_SECRET: 'qa-fixture-jwt-key',
      IP_HASH_SECRET: 'qa-fixture-ip-key',
    };
  });

  afterEach(() => {
    process.env = originalEnvironment;
  });

  it('matches an independently generated HMAC-SHA-256 derivation vector', () => {
    const keys = new RefreshSuccessorKeyService();
    expect(keys.derive(1, context, predecessor)).toBe(expected);
    expect(keys.derive(1, { ...context, tenantId: context.userId }, predecessor)).not.toBe(expected);
    expect(keys.derive(1, context, Buffer.alloc(32, 3))).not.toBe(expected);
  });

  it('resolves stored versions independently of the active write version', () => {
    process.env.AUTH_REFRESH_SUCCESSOR_KEY_ACTIVE_VERSION = '2';
    const keys = new RefreshSuccessorKeyService();
    expect(keys.activeVersion).toBe(2);
    expect(keys.derive(1, context, predecessor)).toBe(expected);
    expect(keys.derive(2, context, predecessor)).not.toBe(expected);
    expect(keys.derive(3, context, predecessor)).toBeNull();
  });

  it.each([
    ['invalid JSON', '{'],
    ['object instead of entry pairs', JSON.stringify({ 1: versionOneKey })],
    ['duplicate versions', JSON.stringify([[1, versionOneKey], [1, versionTwoKey]])],
    ['duplicate key material', JSON.stringify([[1, versionOneKey], [2, versionOneKey]])],
    ['missing active key', JSON.stringify([[2, versionTwoKey]])],
    ['non-integer version', JSON.stringify([[1.5, versionOneKey]])],
    ['out-of-range version', JSON.stringify([[2147483648, versionOneKey]])],
    ['nonpositive version', JSON.stringify([[0, versionOneKey]])],
    ['noncanonical key encoding', JSON.stringify([[1, versionOneKey.slice(0, -1)]])],
    ['wrong key length', JSON.stringify([[1, Buffer.alloc(31, 44).toString('base64')]])],
  ])('rejects %s in startup configuration', (_case, config) => {
    process.env.AUTH_REFRESH_SUCCESSOR_KEYS = config;
    expect(() => new RefreshSuccessorKeyService()).toThrow(/AUTH_REFRESH_SUCCESSOR_KEYS/);
  });

  it.each(['JWT_SECRET', 'IP_HASH_SECRET', 'AUTH_IDENTITY_KEYS'])('rejects key reuse from %s', (variable) => {
    process.env[variable] = variable === 'AUTH_IDENTITY_KEYS'
      ? JSON.stringify({ 1: versionOneKey })
      : versionOneKey;
    expect(() => new RefreshSuccessorKeyService()).toThrow(/distinct, dedicated keys/);
  });

  it.each(['', '0', '01', '1e0', '1\n', '2147483648'])('rejects invalid active version %j', (active) => {
    process.env.AUTH_REFRESH_SUCCESSOR_KEY_ACTIVE_VERSION = active;
    expect(() => new RefreshSuccessorKeyService()).toThrow(/AUTH_REFRESH_SUCCESSOR_KEY_ACTIVE_VERSION/);
  });
});

describe('refresh credential encoding', () => {
  it('rejects base64url aliases and noncanonical input', () => {
    const canonical = predecessor.toString('base64url');
    // Both trailing alphabet characters decode to the same bytes with Node's lenient decoder.
    const alias = canonical.slice(0, -1) + '9';
    expect(Buffer.from(alias, 'base64url')).toEqual(predecessor);
    expect(decodeRefreshCredential(canonical)).toEqual(predecessor);
    for (const invalid of [alias, canonical + '=', canonical + '\n', canonical.slice(1), '+' + canonical.slice(1)]) {
      expect(decodeRefreshCredential(invalid)).toBeNull();
    }
  });

  it('accepts only matching hashes of the canonical wire representation', () => {
    const hash = hashRefreshCredential(expected);
    expect(hashMatchesCredential(hash, expected)).toBe(true);
    expect(hashMatchesCredential(hash + '\n', expected)).toBe(false);
    expect(hashMatchesCredential(hash, predecessor.toString('base64url'))).toBe(false);
    expect(hashMatchesCredential('invalid', expected)).toBe(false);
  });
});
