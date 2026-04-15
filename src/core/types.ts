export interface SearchResult {
  position: number;
  title: string;
  link: string;
  description: string;
  displayUrl: string;
  engine: string;
}

export interface SearchResponse {
  query: string;
  engine: string;
  totalResults: string;
  searchTimeMs: number;
  results: SearchResult[];
  timestamp: string;
}

export interface ParseOptions {
  query: string;
  engine?: "google" | "bing" | "duckduckgo" | "all";
  numResults?: number;
  safeSearch?: boolean;
  language?: string;
  retries?: number;
}

export interface AllEnginesResponse {
  query: string;
  searchTimeMs: number;
  timestamp: string;
  engines: {
    google?: SearchResponse;
    bing?: SearchResponse;
    duckduckgo?: SearchResponse;
  };
  combined: SearchResult[];
}

export type SupportedEngine = "google" | "bing" | "duckduckgo";

export const SUPPORTED_ENGINES: SupportedEngine[] = ["google", "bing", "duckduckgo"];
