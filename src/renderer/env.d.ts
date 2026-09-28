import type { NclApi } from '../shared/contracts';

declare global {
  interface Window {
    ncl: NclApi;
  }
}

export {};
