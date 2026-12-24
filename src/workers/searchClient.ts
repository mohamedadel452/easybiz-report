import type { SortRule } from '../lib/searchEngine';
import type { CatalogFilters, ProductRecord } from '../types/catalog';
import type { WorkerRequest, WorkerResponse } from './search.worker';

class SearchWorkerClient {
  private worker: Worker | null = null;
  private nextRequestId = 1;
  private pending = new Map<number, (items: ProductRecord[]) => void>();
  private readyResolve: (() => void) | null = null;

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = new Worker(new URL('./search.worker.ts', import.meta.url), {
      type: 'module',
    });

    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      if (msg.type === 'READY') {
        this.readyResolve?.();
        this.readyResolve = null;
        return;
      }
      if (msg.type === 'RESULT') {
        const resolver = this.pending.get(msg.requestId);
        if (resolver) {
          this.pending.delete(msg.requestId);
          resolver(msg.items);
        }
      }
    };

    this.worker = worker;
    return worker;
  }

  init(products: ProductRecord[]): Promise<void> {
    const worker = this.ensureWorker();
    return new Promise((resolve) => {
      this.readyResolve = resolve;
      const req: WorkerRequest = { type: 'INIT', products };
      worker.postMessage(req);
    });
  }

  query(
    filters: CatalogFilters,
    sortRules: SortRule[],
    favoriteIds: number[]
  ): Promise<ProductRecord[]> {
    const worker = this.ensureWorker();
    const requestId = this.nextRequestId++;
    return new Promise((resolve) => {
      this.pending.set(requestId, resolve);
      const req: WorkerRequest = {
        type: 'QUERY',
        requestId,
        filters,
        sortRules,
        favoriteIds,
      };
      worker.postMessage(req);
    });
  }

  terminateAndClear(): void {
    this.pending.clear();
    this.readyResolve = null;
    if (this.worker) {
      const req: WorkerRequest = { type: 'CLEAR' };
      this.worker.postMessage(req);
      this.worker.terminate();
      this.worker = null;
    }
  }
}

export const searchWorkerClient = new SearchWorkerClient();
