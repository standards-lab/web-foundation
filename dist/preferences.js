// The reader's theme choice and code-lines preference, applied to the root before first paint, kept
// in localStorage, and followed across tabs, where a cleared choice restores the defaults. A page
// loads it with blocking="render" after its registration module, so the registry is full when it
// runs and no default flashes. With nothing stored the root keeps whatever the page wrote on it.
// utilities.css's .code-lines reads data-code-lines: without it, a code block wraps each long line,
// so nothing scrolls sideways at any width; at scroll, it keeps each line whole and scrolls
// sideways.
import { DEFAULTS, FACETS, profiles } from "./registry.js";
/** The localStorage key, so every page on an origin shares one choice. */
export const KEY = "web-foundation.preferences";
/** Each facet's attribute, the scheme's, and code lines'. */
export const ATTRIBUTES = Object.freeze({
    color: "data-palette",
    space: "data-space",
    type: "data-type",
    scheme: "data-scheme",
    codeLines: "data-code-lines",
});
/** The scheme's values, system (the default) first. */
export const SCHEMES = Object.freeze(["system", "light", "dark"]);
/** Code lines' values, wrap (the default) first. */
export const CODE_LINES = Object.freeze(["wrap", "scroll"]);
const OPTIONS = [
    ["scheme", SCHEMES],
    ["codeLines", CODE_LINES],
];
/** The stored choice, or null when nothing is stored, it isn't a choice, or storage is blocked. */
export function read() {
    try {
        const choice = JSON.parse(localStorage.getItem(KEY) ?? "null");
        return choice && typeof choice === "object" ? choice : null;
    }
    catch {
        return null;
    }
}
/**
 * Applies the choice to el, the root by default, without saving it. A name this page didn't
 * register removes its facet's attribute, so the facet falls back to its default, and the name
 * stays in storage for the pages that registered it. The default scheme or code-lines value, or
 * anything not one of their values, leaves data-scheme or data-code-lines off.
 */
export function apply(choice, el = document.documentElement) {
    for (const facet of FACETS) {
        const name = choice?.[facet];
        if (typeof name === "string" && profiles(facet).includes(name)) {
            el.setAttribute(ATTRIBUTES[facet], name);
        }
        else
            el.removeAttribute(ATTRIBUTES[facet]);
    }
    for (const [key, values] of OPTIONS) {
        const value = choice?.[key];
        if (typeof value === "string" && values.includes(value) && value !== values[0]) {
            el.setAttribute(ATTRIBUTES[key], value);
        }
        else
            el.removeAttribute(ATTRIBUTES[key]);
    }
}
/** Stores the choice, defaults filling its gaps, and returns whether storage took it. */
export function save(choice) {
    const stored = {
        scheme: choice?.scheme ?? SCHEMES[0],
        codeLines: choice?.codeLines ?? CODE_LINES[0],
    };
    for (const facet of FACETS)
        stored[facet] = choice?.[facet] ?? DEFAULTS[facet];
    try {
        localStorage.setItem(KEY, JSON.stringify(stored));
        return true;
    }
    catch {
        return false;
    }
}
const stored = read();
if (stored)
    apply(stored);
addEventListener("storage", (event) => {
    if (event.key !== KEY && event.key !== null)
        return;
    apply(read() ?? {});
});
