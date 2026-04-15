import { performance } from "perf_hooks";
import { HttpClient } from "../utils/http";
import { ParseOptions, SearchResponse, SearchResult } from "../core/types";

export abstract class BaseParser {
  protected http: HttpClient;

  constructor(http: HttpClient) {
    this.http = http;
  }

  abstract parse(options: ParseOptions): Promise<SearchResponse>;

  protected buildResponse(
    query: string,
    results: SearchResult[],
    totalResults: string,
    startTime: number,
    engine: string
  ): SearchResponse {
    const searchTimeMs = Math.round(performance.now() - startTime);
    return {
      query,
      engine,
      totalResults,
      searchTimeMs,
      results,
      timestamp: new Date().toISOString(),
    };
  }

  protected cleanText(text: string): string {
    return text
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
}
