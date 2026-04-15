import * as cheerio from "cheerio";
import { performance } from "perf_hooks";
import { BaseParser } from "./base.parser";
import { ParseOptions, SearchResponse, SearchResult } from "../core/types";
import { NetworkError, ParseError, NoResultsError } from "../errors";
import { exponentialBackoff } from "../utils/delay";

export class BingParser extends BaseParser {
  async parse(options: ParseOptions): Promise<SearchResponse> {
    const {
      query,
      numResults = 10,
      language = "en",
      retries = 2,
    } = options;

    const startTime = performance.now();
    let lastError: Error | undefined;

    for (let attempt = 0; attempt <= retries; attempt++) {
      if (attempt > 0) {
        await exponentialBackoff(attempt - 1);
      }

      try {
        const url = "https://www.bing.com/search";
        const html = await this.http.get(url, {
          q: query,
          count: numResults,
          setlang: language,
        });

        const results = this.parseHtml(html, numResults);

        if (results.length === 0) {
          throw new NoResultsError(query, "bing");
        }

        const $ = cheerio.load(html);
        const totalResults = this.cleanText($(".sb_count").first().text()) || "Unknown";

        return this.buildResponse(query, results, totalResults, startTime, "bing");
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

    throw lastError ?? new ParseError("Bing parsing failed after retries", "");
  }

  parseHtml(html: string, numResults: number): SearchResult[] {
    const $ = cheerio.load(html);
    const results: SearchResult[] = [];
    let position = 1;

    $("li.b_algo").each((_i, el) => {
      if (results.length >= numResults) return false;

      const block = $(el);

      const titleEl = block.find("h2 a");
      const title = this.cleanText(titleEl.text());
      if (!title) return;

      const link = titleEl.attr("href") ?? "";
      if (!link || !link.startsWith("http")) return;

      const description =
        this.cleanText(block.find("p.b_lineclamp2").text()) ||
        this.cleanText(block.find("p").first().text());

      const displayUrl =
        this.cleanText(block.find("cite").first().text()) ||
        this.cleanText(block.find(".b_attribution").first().text());

      results.push({
        position: position++,
        title,
        link,
        description,
        displayUrl,
        engine: "bing",
      });
    });

    return results;
  }
}
