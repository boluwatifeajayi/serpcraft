import * as cheerio from "cheerio";
import { performance } from "perf_hooks";
import { BaseParser } from "./base.parser";
import { ParseOptions, SearchResponse, SearchResult } from "../core/types";
import { NetworkError, ParseError, NoResultsError } from "../errors";
import { exponentialBackoff } from "../utils/delay";

export class GoogleParser extends BaseParser {
  async parse(options: ParseOptions): Promise<SearchResponse> {
    const {
      query,
      numResults = 10,
      safeSearch = false,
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
        const url = "https://www.google.com/search";
        const html = await this.http.get(url, {
          q: query,
          num: numResults,
          hl: language,
          safe: safeSearch ? "active" : "off",
        });

        const results = this.parseHtml(html, numResults);

        if (results.length === 0) {
          throw new NoResultsError(query, "google");
        }

        const totalResultsEl = cheerio.load(html)("#result-stats").text();
        const totalResults = totalResultsEl || "Unknown";

        return this.buildResponse(query, results, totalResults, startTime, "google");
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

    throw lastError ?? new ParseError("Google parsing failed after retries", "");
  }

  parseHtml(html: string, numResults: number): SearchResult[] {
    const $ = cheerio.load(html);
    const results: SearchResult[] = [];
    const seenLinks = new Set<string>();
    let position = 1;

    const blocks = $("div.g, div[data-hveid], div[jscontroller]").filter(
      (_i, el) => {
        const hasH3 = $(el).find("h3").length > 0;
        const hasLink = $(el).find("a[href]").length > 0;
        return hasH3 && hasLink;
      }
    );

    blocks.each((_i, el) => {
      if (results.length >= numResults) return false;

      const block = $(el);

      const title = this.cleanText(block.find("h3").first().text());
      if (!title) return;

      let link = "";
      block.find("a[href]").each((_j, a) => {
        const href = $(a).attr("href") ?? "";
        if (
          href.startsWith("http") &&
          !href.includes("google.com/search") &&
          !href.includes("accounts.google") &&
          !href.includes("support.google") &&
          !href.includes("policies.google")
        ) {
          link = href;
          return false;
        }
      });

      // The block selectors match nested wrappers, so one result can come up several times
      if (!link || seenLinks.has(link)) return;
      seenLinks.add(link);

      let description = "";
      const dataSncf = block.find("[data-sncf]");
      if (dataSncf.length > 0) {
        description = this.cleanText(dataSncf.find("span").first().text());
      }
      if (!description) {
        description = this.cleanText(block.find("div.VwiC3b").first().text());
      }
      if (!description) {
        let longest = "";
        block.find("span").each((_j, span) => {
          const t = $(span).text().trim();
          if (t.length > longest.length) longest = t;
        });
        description = this.cleanText(longest);
      }

      const displayUrl = this.cleanText(block.find("cite").first().text());

      results.push({
        position: position++,
        title,
        link,
        description,
        displayUrl,
        engine: "google",
      });
    });

    return results;
  }
}
