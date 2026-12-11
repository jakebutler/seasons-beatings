/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as bells from "../bells.js";
import type * as campaigns from "../campaigns.js";
import type * as evidence from "../evidence.js";
import type * as executions from "../executions.js";
import type * as inputs from "../inputs.js";
import type * as jobs from "../jobs.js";
import type * as limits from "../limits.js";
import type * as prompts from "../prompts.js";
import type * as rounds_santa from "../rounds/santa.js";
import type * as rounds_snooze from "../rounds/snooze.js";
import type * as service from "../service.js";
import type * as windows from "../windows.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  bells: typeof bells;
  campaigns: typeof campaigns;
  evidence: typeof evidence;
  executions: typeof executions;
  inputs: typeof inputs;
  jobs: typeof jobs;
  limits: typeof limits;
  prompts: typeof prompts;
  "rounds/santa": typeof rounds_santa;
  "rounds/snooze": typeof rounds_snooze;
  service: typeof service;
  windows: typeof windows;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
