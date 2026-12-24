import { describe, expect, it } from 'vitest';
import { encryptCatalogPayload } from '../../scripts/build-data.mjs';
import { decryptCatalogArrayBuffer } from '../crypto/decrypt';
import { createSyntheticPayload } from './fixtures/syntheticCatalog';

describe('Web Crypto browser decryption compatibility with Node CLI output', () => {
  it('decrypts EBC1 Node-encrypted payload via SubtleCrypto PBKDF2 + AES-GCM + DecompressionStream', async () => {
    const payload = createSyntheticPayload();
    const encryptedNodeBuffer = encryptCatalogPayload(payload, {
      username: 'AbdoReda',
      password: 'StrongWebCryptoPassword!2026',
      iterations: 100_000,
    });

    const ab = new Uint8Array(encryptedNodeBuffer).buffer;

    const stages: string[] = [];
    const decrypted = await decryptCatalogArrayBuffer(
      ab,
      { username: 'abdoreda', password: 'StrongWebCryptoPassword!2026' },
      (stage) => stages.push(stage)
    );

    expect(decrypted).toEqual(payload);
    expect(stages).toEqual([
      'deriving_key',
      'decrypting',
      'decompressing',
      'validating',
    ]);
  });

  it('rejects wrong password cleanly with INVALID_CREDENTIALS', async () => {
    const payload = createSyntheticPayload();
    const encryptedNodeBuffer = encryptCatalogPayload(payload, {
      username: 'admin',
      password: 'StrongWebCryptoPassword!2026',
      iterations: 100_000,
    });

    const ab = new Uint8Array(encryptedNodeBuffer).buffer;

    await expect(
      decryptCatalogArrayBuffer(ab, {
        username: 'admin',
        password: 'WrongPassword123456',
      })
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
  });
});
