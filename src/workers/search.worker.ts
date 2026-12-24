import { CatalogSearchEngine, type SortRule } from '../lib/searchEngine';
import type { CatalogFilters, ProductRecord } from '../types/catalog';

export type WorkerRequest =
  | { type: 'INIT'; products: ProductRecord[] }
  | {
      type: 'QUERY';
      requestId: number;
      filters: CatalogFilters;
      sortRules: SortRule[];
      favoriteIds: number[];
    }
  | { type: 'CLEAR' };

export type WorkerResponse =
  | { type: 'READY'; count: number }
  | { type: 'RESULT'; requestId: number; items: ProductRecord[] }
  | { type: 'CLEARED' };

const engine = new CatalogSearchEngine([]);

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  if (msg.type === 'INIT') {
    engine.setProducts(msg.products);
    const reply: WorkerResponse = { type: 'READY', count: msg.products.length };
    self.postMessage(reply);
    return;
  }

  if (msg.type === 'CLEAR') {
    engine.setProducts([]);
    const reply: WorkerResponse = { type: 'CLEARED' };
    self.postMessage(reply);
    return;
  }

  if (msg.type === 'QUERY') {
    const items = engine.query(msg.filters, msg.sortRules, new Set(msg.favoriteIds));
    const reply: WorkerResponse = {
      type: 'RESULT',
      requestId: msg.requestId,
      items,
    };
    self.postMessage(reply);
  }
};
