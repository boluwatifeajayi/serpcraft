#!/usr/bin/env node

import { Command } from "commander";
import chalk from "chalk";
import Table from "cli-table3";
import ora from "ora";
import { SerpCraft } from "../core/parser";
import { SUPPORTED_ENGINES, SearchResult } from "../core/types";
import {
  SerpCraftError,
  EngineNotSupportedError,
  NoResultsError,
  RateLimitError,
} from "../errors";
import packageJson from "../../package.json";

const program = new Command();

program
  .name("serpcraft")
  .description("Scrape and parse search engine results from Google, Bing, and DuckDuckGo")
  .version(packageJson.version, "-v, --version", "Output the current version");

program
  .command("search <query>")
  .description("Search for a query and return results")
  .option("-e, --engine <engine>", "Search engine: google|bing|duckduckgo|all", "google")
  .option("-n, --results <number>", "Number of results to return", "10")
  .option("-o, --output <format>", "Output format: table|json|csv", "table")
  .option("-l, --language <lang>", "Language code", "en")
  .option("--no-color", "Disable colors in output")
  .action(async (query: string, options: {
    engine: string;
    results: string;
    output: string;
    language: string;
    color: boolean;
  }) => {
    if (!options.color) {
      chalk.level = 0;
    }

    const numResults = parseInt(options.results, 10);
    if (isNaN(numResults) || numResults < 1) {
      console.error(chalk.red("Error: --results must be a positive integer"));
      process.exit(1);
    }

    const validEngines = [...SUPPORTED_ENGINES, "all"];
    if (!validEngines.includes(options.engine)) {
      console.error(
        chalk.red(
          `Error: Invalid engine "${options.engine}". Valid options: ${validEngines.join(", ")}`
        )
      );
      process.exit(1);
    }

    const spinner = ora({
      text: chalk.cyan(`Searching ${options.engine} for "${query}"...`),
      color: "cyan",
    }).start();

    try {
      const serp = new SerpCraft({ defaultNumResults: numResults });

      if (options.engine === "all") {
        const response = await serp.parseAll({
          query,
          numResults,
          language: options.language,
        });

        spinner.succeed(
          chalk.green(
            `Found ${response.combined.length} combined results in ${response.searchTimeMs}ms`
          )
        );

        outputResults(response.combined, options.output, query, response.searchTimeMs);
      } else {
        const response = await serp.parse({
          query,
          engine: options.engine as "google" | "bing" | "duckduckgo",
          numResults,
          language: options.language,
        });

        spinner.succeed(
          chalk.green(
            `Found ${response.results.length} results in ${response.searchTimeMs}ms`
          )
        );

        if (options.output === "json") {
          console.log(JSON.stringify(response, null, 2));
        } else if (options.output === "csv") {
          outputCsv(response.results);
        } else {
          outputTable(response.results);
          console.log(
            chalk.dim(
              `\nQuery: "${response.query}" | Engine: ${response.engine} | Total: ${response.totalResults} | Time: ${response.searchTimeMs}ms`
            )
          );
        }
      }
    } catch (err) {
      spinner.fail(chalk.red("Search failed"));

      if (err instanceof RateLimitError) {
        console.error(
          chalk.yellow(
            `Rate limited. Retry after ${err.retryAfter} seconds.`
          )
        );
      } else if (err instanceof NoResultsError) {
        console.error(chalk.yellow("No results found for your query."));
      } else if (err instanceof EngineNotSupportedError) {
        console.error(chalk.red(err.message));
      } else if (err instanceof SerpCraftError) {
        console.error(chalk.red(`Error (${err.statusCode}): ${err.message}`));
      } else if (err instanceof Error) {
        console.error(chalk.red(`Unexpected error: ${err.message}`));
      }

      process.exit(1);
    }
  });

program
  .command("engines")
  .description("List all supported search engines")
  .action(() => {
    console.log(chalk.bold("\nSupported Search Engines:\n"));
    for (const engine of SUPPORTED_ENGINES) {
      const info: Record<string, string> = {
        google: "Comprehensive results, may rate-limit quickly",
        bing: "Good coverage, more lenient rate limiting",
        duckduckgo: "Privacy-focused, uses POST HTML endpoint",
      };
      console.log(
        `  ${chalk.green("✓")} ${chalk.bold(engine.padEnd(14))} ${chalk.dim(info[engine] ?? "")}`
      );
    }
    console.log(
      `\n  ${chalk.cyan("tip")} Use ${chalk.bold("--engine all")} to query all engines simultaneously.\n`
    );
  });

function outputResults(
  results: SearchResult[],
  format: string,
  query: string,
  searchTimeMs: number
): void {
  if (format === "json") {
    console.log(JSON.stringify({ query, searchTimeMs, results }, null, 2));
  } else if (format === "csv") {
    outputCsv(results);
  } else {
    outputTable(results);
    console.log(
      chalk.dim(
        `\nQuery: "${query}" | Results: ${results.length} | Time: ${searchTimeMs}ms`
      )
    );
  }
}

function outputTable(results: SearchResult[]): void {
  const table = new Table({
    head: [
      chalk.bold.cyan("#"),
      chalk.bold.cyan("Title"),
      chalk.bold.cyan("Domain"),
      chalk.bold.cyan("Description"),
      chalk.bold.cyan("Engine"),
    ],
    colWidths: [4, 52, 22, 82, 12],
    wordWrap: true,
    style: { head: [], border: [] },
  });

  for (const result of results) {
    const title =
      result.title.length > 50
        ? result.title.slice(0, 47) + "..."
        : result.title;

    let domain = "";
    try {
      domain = new URL(result.link).hostname;
    } catch {
      domain = result.link.slice(0, 20);
    }

    const description =
      result.description.length > 80
        ? result.description.slice(0, 77) + "..."
        : result.description;

    table.push([
      chalk.bold(String(result.position)),
      chalk.white(title),
      chalk.blue(domain),
      chalk.dim(description),
      chalk.magenta(result.engine),
    ]);
  }

  console.log(table.toString());
}

function outputCsv(results: SearchResult[]): void {
  const escape = (s: string): string => `"${s.replace(/"/g, '""')}"`;
  console.log("position,title,link,description,engine");
  for (const r of results) {
    console.log(
      [
        r.position,
        escape(r.title),
        escape(r.link),
        escape(r.description),
        escape(r.engine),
      ].join(",")
    );
  }
}

program.parse(process.argv);
