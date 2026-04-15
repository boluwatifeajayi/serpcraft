export class SerpCraftError extends Error {
  public statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "SerpCraftError";
    this.statusCode = statusCode;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class EngineNotSupportedError extends SerpCraftError {
  constructor(engine: string) {
    super(`Engine "${engine}" is not supported. Use: google, bing, duckduckgo, or all.`, 400);
    this.name = "EngineNotSupportedError";
  }
}

export class ParseError extends SerpCraftError {
  public raw: string;

  constructor(message: string, raw: string) {
    super(message, 500);
    this.name = "ParseError";
    this.raw = raw;
  }
}

export class NetworkError extends SerpCraftError {
  public originalError: unknown;

  constructor(message: string, originalError: unknown) {
    super(message, 503);
    this.name = "NetworkError";
    this.originalError = originalError;
  }
}

export class RateLimitError extends SerpCraftError {
  public retryAfter: number;

  constructor(message: string, retryAfter: number) {
    super(message, 429);
    this.name = "RateLimitError";
    this.retryAfter = retryAfter;
  }
}

export class NoResultsError extends SerpCraftError {
  constructor(query: string, engine: string) {
    super(`No results found for query "${query}" on ${engine}.`, 404);
    this.name = "NoResultsError";
  }
}
