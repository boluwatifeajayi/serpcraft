import packageJson from "../package.json";
import { SerpCraft } from "./core/parser";

export { SerpCraft };
export default SerpCraft;

export type {
  SearchResult,
  SearchResponse,
  ParseOptions,
  AllEnginesResponse,
  SupportedEngine,
} from "./core/types";

export { SUPPORTED_ENGINES } from "./core/types";

export {
  SerpCraftError,
  EngineNotSupportedError,
  ParseError,
  NetworkError,
  RateLimitError,
  NoResultsError,
} from "./errors";

export const VERSION: string = packageJson.version;
