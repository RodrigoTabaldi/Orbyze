export interface ApiFieldError {
  field: string;
  message: string;
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  requestId: string;
  details?: ApiFieldError[];
  currentVersion?: number;
  currentSnapshot?: Record<string, unknown>;
  cyclePath?: string[];
  retryAfterSeconds?: number;
}

export class ApiDomainError extends Error {
  readonly code: string;
  readonly statusCode: number;
  readonly details?: ApiFieldError[];
  readonly currentVersion?: number;
  readonly currentSnapshot?: Record<string, unknown>;
  readonly cyclePath?: string[];
  readonly retryAfterSeconds?: number;

  constructor(options: {
    code: string;
    message: string;
    statusCode: number;
    details?: ApiFieldError[];
    currentVersion?: number;
    currentSnapshot?: Record<string, unknown>;
    cyclePath?: string[];
    retryAfterSeconds?: number;
  }) {
    super(options.message);
    this.name = 'ApiDomainError';
    this.code = options.code;
    this.statusCode = options.statusCode;
    this.details = options.details;
    this.currentVersion = options.currentVersion;
    this.currentSnapshot = options.currentSnapshot;
    this.cyclePath = options.cyclePath;
    this.retryAfterSeconds = options.retryAfterSeconds;
  }
}
