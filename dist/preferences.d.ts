import type { Facet } from "./registry.ts";
/** A key of a choice: each facet, the scheme, and long lines in code blocks. */
export type Key = Facet | "scheme" | "codeLines";
/** A choice as save() stores it: a registered name per facet, a SCHEMES and a CODE_LINES value. */
export type Choice = Record<Key, string>;
/** A choice as read() or another page hands it over: any key may be missing or hold anything. */
export type Loose = Partial<Record<Key, unknown>>;
/** The localStorage key, so every page on an origin shares one choice. */
export declare const KEY = "web-foundation.preferences";
/** Each facet's attribute, the scheme's, and code lines'. */
export declare const ATTRIBUTES: Readonly<Record<Key, string>>;
/** The scheme's values, system (the default) first. */
export declare const SCHEMES: readonly string[];
/** Code lines' values, wrap (the default) first. */
export declare const CODE_LINES: readonly string[];
/** The stored choice, or null when nothing is stored, it isn't a choice, or storage is blocked. */
export declare function read(): Loose | null;
/**
 * Applies the choice to el, the root by default, without saving it. A name this page didn't
 * register removes its facet's attribute, so the facet falls back to its default, and the name
 * stays in storage for the pages that registered it. The default scheme or code-lines value, or
 * anything not one of their values, leaves data-scheme or data-code-lines off.
 */
export declare function apply(choice: Loose | null, el?: Element): void;
/** Stores the choice, defaults filling its gaps, and returns whether storage took it. */
export declare function save(choice: Partial<Choice> | null): boolean;
