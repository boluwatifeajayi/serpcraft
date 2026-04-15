import * as cheerio from "cheerio";
import { performance } from "perf_hooks";
import { BaseParser } from "./base.parser";
import { ParseOptions, SearchResponse, SearchResult } from "../core/types";
import { NetworkError, ParseError, NoResultsError } from "../errors";
import { exponentialBackoff } from "../utils/delay";

export class DuckDuckGoParser extends BaseParser {
  async parse(options: ParseOptions): Promise<SearchResponse> {
    const {
      query,
      numResults = 10,
      retries = 2,
    } = options;

    const startTime = performance.now();
    let lastError: Error | undefined;

    for (let attempt = 0; attempt <= retries; attempt++) {
      if (attempt > 0) {
        await exponentialBackoff(attempt - 1);
      }

      try {
        const url = "https://html.duckduckgo.com/html/";
        const body = `q=${encodeURIComponent(query)}`;
        const html = await this.http.post(url, body);

        const results = this.parseHtml(html, numResults);

        if (results.length === 0) {
          throw new NoResultsError(query, "duckduckgo");
        }

        return this.buildResponse(query, results, "Unknown", startTime, "duckduckgo");
      } catch (err) {
        if (err instanceof NoResultsError) throw err;
        if (err instanceof NetworkError || err instanceof ParseError) {
          lastError = err;
          if (attempt === retries) break;
          continue;
        }
        if (err instanceof Error) {
          lastError = err;
          if (attempt === retries) break;
          continue;
        }
        throw err;
      }
    }

    throw lastError ?? new ParseError("DuckDuckGo parsing failed after retries", "");
  }

  parseHtml(html: string, numResults: number): SearchResult[] {
    const $ = cheerio.load(html);
    const results: SearchResult[] = [];
    let position = 1;

    $("div.result, div.results_links").each((_i, el) => {
      if (results.length >= numResults) return false;

      const block = $(el);

      const titleEl =
        block.find("h2.result__title a").first().length > 0
          ? block.find("h2.result__title a").first()
          : block.find("a.result__a").first();

      const title = this.cleanText(titleEl.text());
      if (!title) return;

      let link = titleEl.attr("href") ?? "";

      if (link.includes("uddg=")) {
        try {
          const urlParams = new URLSearchParams(link.split("?")[1] ?? "");
          const uddg = urlParams.get("uddg");
          if (uddg) link = decodeURIComponent(uddg);
        } catch {
          // keep original link if parsing fails
        }
      }

      if (!link || (!link.startsWith("http") && !link.startsWith("//"))) return;
      if (link.startsWith("//")) link = "https:" + link;

      const description = this.cleanText(block.find("a.result__snippet").text());
      const displayUrl = this.cleanText(block.find("span.result__url").text());

      results.push({
        position: position++,
        title,
        link,
        description,
        displayUrl,
        engine: "duckduckgo",
      });
    });

    return results.slice(0, numResults);
  }
}
