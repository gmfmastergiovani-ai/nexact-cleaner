export type RecycleBinAssessment =
  | { readonly status: 'UNAVAILABLE' | 'UNKNOWN' }
  | { readonly status: 'SUPPORTED_FOR_ITEM'; readonly preventsPermanentFallback: true };

export type RecycleBinReceipt =
  | {
    readonly outcome: 'RECYCLED';
    readonly operationId: string;
    readonly itemId: string;
    readonly volumeId: string;
    readonly localShellReference: string;
    readonly recordedAt: string;
    readonly restoreAvailability: 'CONDITIONAL';
  }
  | {
    readonly outcome: 'SKIPPED' | 'RECOVERY_REQUIRED';
    readonly operationId: string;
    readonly itemId: string;
    readonly reason: 'UNAVAILABLE' | 'UNSUPPORTED_VOLUME' | 'NO_VERIFIABLE_RECEIPT' | 'ABORTED';
  };
