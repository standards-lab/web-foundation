// The page's registry of the profiles it can apply, per facet, in one store at the well-known
// global key Symbol.for("web-foundation.registry"), so every copy of this module, from any URL or
// tag, registers into the same lists.
/** The facets; the scheme is not one. */
export const FACETS = Object.freeze(["color", "space", "type"]);
/** Each facet's default profile: the one both CSS entries apply with no attribute. */
export const DEFAULTS = Object.freeze({
    color: "zen",
    space: "regular",
    type: "mono",
});
const KEY = Symbol.for("web-foundation.registry");
const scope = globalThis;
scope[KEY] ??= { color: [], space: [], type: [] };
const store = scope[KEY];
function facetOf(facet) {
    if (!FACETS.includes(facet)) {
        throw new TypeError(`registry: unknown facet ${facet}; expected one of ${FACETS.join(", ")}`);
    }
    return facet;
}
/** Lists a profile's name under its facet, once; it keeps its first place. */
export function register(facet, name) {
    facetOf(facet);
    if (typeof name !== "string" || name === "") {
        throw new TypeError(`registry: a ${facet} profile's name must be a non-empty string`);
    }
    const names = (store[facet] ??= []);
    if (!names.includes(name))
        names.push(name);
}
/** A copy of the facet's names, in registration order. */
export function profiles(facet) {
    return [...(store[facetOf(facet)] ?? [])];
}
