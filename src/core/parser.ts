import { performance } from "perf_hooks";
import { HttpClient } from "../utils/http";
import { GoogleParser } from "../parsers/google.parser";
import { BingParser } from "../parsers/bing.parser";
import { DuckDuckGoParser } from "../parsers/duckduckgo.parser";
import {
  ParseOptions,
  SearchResponse,
  AllEnginesResponse,
  SearchResult,
  SUPPORTED_ENGINES,
} from "./types";
import { EngineNotSupportedError } from "../errors";

interface SerpCraftOptions {
  defaultLanguage?: string;
  defaultNumResults?: number;
  retries?: number;
}

export class SerpCraft {
  private google: GoogleParser;
  private bing: BingParser;
  private duckduckgo: DuckDuckGoParser;
  private defaultLanguage: string;
  private defaultNumResults: number;
  private defaultRetries: number;

  constructor(options: SerpCraftOptions = {}) {
    const http = new HttpClient();
    this.google = new GoogleParser(http);
    this.bing = new BingParser(http);
    this.duckduckgo = new DuckDuckGoParser(http);
    this.defaultLanguage = options.defaultLanguage ?? "en";
    this.defaultNumResults = options.defaultNumResults ?? 10;
    this.defaultRetries = options.retries ?? 2;
  }

  async parse(options: ParseOptions): Promise<SearchResponse> {
    const engine = options.engine ?? "google";

    if (engine !== "all" && !SUPPORTED_ENGINES.includes(engine as typeof SUPPORTED_ENGINES[number])) {
      throw new EngineNotSupportedError(engine);
    }

    const merged: ParseOptions = {
      language: this.defaultLanguage,
      numResults: this.defaultNumResults,
      retries: this.defaultRetries,
      ...options,
    };

    switch (engine) {
      case "google":
        return this.google.parse(merged);
      case "bing":
        return this.bing.parse(merged);
      case "duckduckgo":
        return this.duckduckgo.parse(merged);
      default:
        throw new EngineNotSupportedError(engine);
    }
  }

  async parseAll(
    options: Omit<ParseOptions, "engine">
  ): Promise<AllEnginesResponse> {
    const startTime = performance.now();

    const merged: ParseOptions = {
      language: this.defaultLanguage,
      numResults: this.defaultNumResults,
      retries: this.defaultRetries,
      ...options,
    };

    const [googleResult, bingResult, duckduckgoResult] = await Promise.all([
      this.google.parse({ ...merged, engine: "google" }).catch((err: Error) => ({
        _error: err,
      })),
      this.bing.parse({ ...merged, engine: "bing" }).catch((err: Error) => ({
        _error: err,
      })),
      this.duckduckgo
        .parse({ ...merged, engine: "duckduckgo" })
        .catch((err: Error) => ({ _error: err })),
    ]);

    if ("_error" in googleResult && "_error" in bingResult && "_error" in duckduckgoResult) {
      throw googleResult._error;
    }

    const engines: AllEnginesResponse["engines"] = {};

    if (!("_error" in googleResult)) {
      engines.google = googleResult as SearchResponse;
    }
    if (!("_error" in bingResult)) {
      engines.bing = bingResult as SearchResponse;
    }
    if (!("_error" in duckduckgoResult)) {
      engines.duckduckgo = duckduckgoResult as SearchResponse;
    }

    const combined = this.mergeResults(engines);
    const searchTimeMs = Math.round(performance.now() - startTime);

    return {
      query: options.query,
      searchTimeMs,
      timestamp: new Date().toISOString(),
      engines,
      combined,
    };
  }

  private mergeResults(
    engines: AllEnginesResponse["engines"]
  ): SearchResult[] {
    const urlPositions = new Map<string, number[]>();
    const urlResult = new Map<string, SearchResult>();

    const allResults: SearchResult[] = [
      ...(engines.google?.results ?? []),
      ...(engines.bing?.results ?? []),
      ...(engines.duckduckgo?.results ?? []),
    ];

    for (const result of allResults) {
      const key = result.link;
      if (!urlPositions.has(key)) {
        urlPositions.set(key, []);
        urlResult.set(key, result);
      }
      urlPositions.get(key)!.push(result.position);
    }

    const ranked: Array<{ result: SearchResult; avgPos: number }> = [];

    for (const [url, positions] of urlPositions.entries()) {
      const avg = positions.reduce((a, b) => a + b, 0) / positions.length;
      ranked.push({ result: urlResult.get(url)!, avgPos: avg });
    }

    ranked.sort((a, b) => a.avgPos - b.avgPos);

    return ranked.map((r, i) => ({ ...r.result, position: i + 1 }));
  }
}
