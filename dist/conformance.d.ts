import type { Facet } from "./registry.ts";
/** One rule a profile breaks, and what broke, in words. */
export interface Failure {
    rule: string;
    message: string;
}
/**
 * Each facet's rule names, in the order check() reports them:
 *
 * - tokens: color's sixteen tokens are each a color, in light and in dark; space's --space-base,
 *   --line-s, --line-m, and --radius-base are lengths; type's four role fonts and four role
 *   leadings are set.
 * - color-only, space-only, type-only: no other facet's token is set.
 * - layer: the block is in the facet's sub-layer, such as foundation.tokens.color.
 * - specificity: the selector is :where([data-palette="<name>"]), or the facet's attribute.
 * - paints (color): a scope paints its background from its --bg and its text from its --fg.
 * - surfaces (color): --bg, --bg-1, and --bg-2 each step closer to --fg's luminance.
 * - contrast (color): --fg on --bg reaches 4.5:1, WCAG's AA for body text, in light and in dark.
 * - scale (space): the nine steps derived from --space-base ascend strictly.
 * - scale (type): the text steps ascend strictly, and each role font resolves to a family.
 * - registered: the registry lists the name under the facet.
 */
export declare const RULES: Readonly<Record<Facet, readonly string[]>>;
/** The rules facet's profile `name` breaks, each at most once, in RULES's order: [] conforms. */
export declare function check(facet: Facet, name: string): Promise<Failure[]>;
