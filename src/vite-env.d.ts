/// <reference types="vite/client" />

declare module '../../scripts/build-data.mjs' {
  import type { CatalogPayload } from '../types/catalog';

  export function extractCatalogFromSqlite(
    dbPath: string,
    options?: { generatedAt?: string; hasBiReport?: boolean }
  ): CatalogPayload;

  export function encryptCatalogPayload(
    payload: CatalogPayload,
    options: { username?: string; password: string; iterations?: number }
  ): Buffer;

  export function decryptCatalogBufferNode(
    buffer: Buffer,
    options: { username?: string; password: string }
  ): CatalogPayload;
}
