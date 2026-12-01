// The page's keyboard shortcuts: an element with data-keys is focused by its keys and, unless it is
// a field, then clicked, and register() binds a handler. One store at the well-known global key
// Symbol.for("web-foundation.keys") is shared by every copy, and the first copy to load installs
// the one listener, so a key never fires twice; the modals focus has entered, at
// Symbol.for("web-foundation.keys.modals"), are shared alike.
import { keyshortcuts, matches, normalize, parse, problem, stringify } from "./keys-grammar.js";
const KEY = Symbol.for("web-foundation.keys");
const scope = globalThis;
scope[KEY] ??= { registered: [], wait: 1500, listening: false };
const store = scope[KEY];
const MODALS = Symbol.for("web-foundation.keys.modals");
const tracking = !scope[MODALS];
scope[MODALS] ??= [];
const entered = scope[MODALS];
const agent = navigator;
const mac = /mac|iphone|ipad/i.test(agent.userAgentData?.platform ?? navigator.platform);
const MODIFIER_KEYS = new Set(["Shift", "Control", "Alt", "Meta", "AltGraph", "CapsLock", "OS"]);
/** Binds keys to a handler with no element; returns a function that removes this binding. */
export function register(keys, label, handler) {
    const reason = problem(keys);
    if (reason)
        throw new TypeError(`keys: ${reason}`);
    if (typeof label !== "string")
        throw new TypeError("keys: a binding's label must be a string");
    if (typeof handler !== "function") {
        throw new TypeError("keys: a binding's handler must be a function");
    }
    const entry = { keys, label, handler };
    store.registered.push(entry);
    return () => {
        const index = store.registered.indexOf(entry);
        if (index !== -1)
            store.registered.splice(index, 1);
    };
}
/** The waits between presses, in ms, a reader can pick. */
export const WAITS = [1000, 1500, 3000, 5000];
const STORAGE = "web-foundation.keys";
const VALID = {
    enabled: (value) => typeof value === "boolean",
    wait: (value) => WAITS.some((ms) => ms === value),
};
const isSetting = (name) => name in VALID;
const defaults = () => ({ enabled: true, wait: store.wait });
function stored() {
    let saved;
    try {
        saved = JSON.parse(localStorage.getItem(STORAGE) ?? "null");
    }
    catch {
        return {};
    }
    if (!saved || typeof saved !== "object")
        return {};
    const values = saved;
    return Object.fromEntries(Object.keys(VALID)
        .filter((name) => isSetting(name) && VALID[name](values[name]))
        .map((name) => [name, values[name]]));
}
function persist(next) {
    try {
        if (Object.keys(next).length === 0)
            localStorage.removeItem(STORAGE);
        else
            localStorage.setItem(STORAGE, JSON.stringify(next));
        return true;
    }
    catch {
        return false;
    }
}
/** The settings in effect: the reader's where stored and valid, else the defaults. */
export function settings() {
    return { ...defaults(), ...stored() };
}
/**
 * Stores the reader's change, a default or null removing a setting, and returns the settings; where
 * storage is blocked the change is lost.
 */
export function changeSettings(change) {
    const next = stored();
    const fallback = defaults();
    for (const [name, value] of Object.entries(change)) {
        if (!isSetting(name))
            throw new TypeError(`keys: "${name}" is not a setting`);
        if (value !== null && !VALID[name](value)) {
            throw new TypeError(`keys: ${JSON.stringify(value)} is not a ${name} the reader can choose`);
        }
        if (value === null || value === fallback[name])
            delete next[name];
        else
            next[name] = value;
    }
    persist(next);
    declare();
    return settings();
}
const isCharacter = (press) => !press.control && !press.alt && !press.meta && [...press.key].length === 1;
function effective(binding, current) {
    const alternatives = parse(binding, { mac });
    if (!alternatives || current.enabled)
        return alternatives;
    return alternatives.filter((sequence) => !sequence.every(isCharacter));
}
function declare() {
    const current = settings();
    for (const el of document.querySelectorAll("[data-keys]")) {
        const alternatives = effective(el.getAttribute("data-keys"), current);
        const value = alternatives && keyshortcuts(alternatives);
        if (!value)
            el.removeAttribute("aria-keyshortcuts");
        else if (el.getAttribute("aria-keyshortcuts") !== value) {
            el.setAttribute("aria-keyshortcuts", value);
        }
    }
}
const origin = (event) => event.composedPath()[0];
function focused() {
    let el = document.activeElement;
    while (el?.shadowRoot?.activeElement)
        el = el.shadowRoot.activeElement;
    return el;
}
function* flat(node) {
    for (let at = node; at;) {
        yield at;
        at = (at instanceof Element && at.assignedSlot) || at.parentNode;
        if (at instanceof ShadowRoot)
            at = at.host;
    }
}
const within = (element, node) => flat(node).some((at) => at === element);
const modalOf = (node) => flat(node).find((at) => at instanceof Element && at.matches(":modal")) ?? null;
function enter(modal) {
    const open = entered.filter((el) => el !== modal && el.matches(":modal"));
    entered.splice(0, entered.length, ...open, ...(modal ? [modal] : []));
}
function onfocusin(event) {
    enter(modalOf(origin(event)));
}
function modals() {
    enter(modalOf(focused()));
    const recorded = entered.toReversed();
    const light = [...document.querySelectorAll(":modal")].filter((el) => !recorded.includes(el));
    return [...recorded, ...light];
}
function isField(el) {
    return (el instanceof HTMLElement &&
        (el.isContentEditable || el.closest("input, textarea, select") !== null));
}
const warned = new WeakMap();
function elementBinding(el, current) {
    const keys = el.getAttribute("data-keys");
    const alternatives = effective(keys, current);
    if (alternatives)
        return { el, keys: keys ?? "", alternatives };
    const seen = warned.get(el) ?? new Set();
    if (!seen.has(keys)) {
        console.warn(`keys: data-keys binds nothing: ${problem(keys)}`, el);
        warned.set(el, seen.add(keys));
    }
    return null;
}
const isActiveElement = (el) => !el.matches(":disabled") && !el.closest("[inert]") && el.checkVisibility();
function active(current, closed = null) {
    const modal = modals().find((el) => el !== closed);
    const elements = [...document.querySelectorAll("[data-keys]")]
        .filter((el) => (!modal || within(modal, el)) && !(closed && within(closed, el)) && isActiveElement(el))
        .map((el) => elementBinding(el, current))
        .filter((binding) => binding !== null);
    if (modal)
        return elements;
    const registered = store.registered.map((entry) => ({
        entry,
        keys: entry.keys,
        alternatives: effective(entry.keys, current) ?? [],
    }));
    return [...elements, ...registered];
}
let pending = null;
const snapshot = ({ key, code, shiftKey, altKey, ctrlKey, metaKey }) => ({
    key,
    code,
    shiftKey,
    altKey,
    ctrlKey,
    metaKey,
});
const SETTLE = 100;
let ended = null;
function oncompositionend() {
    ended = performance.now();
}
function settling() {
    const at = ended;
    ended = null;
    return at !== null && performance.now() - at < SETTLE;
}
const passed = (event) => event.defaultPrevented || event.repeat || event.isComposing;
const silent = (event) => passed(event) ||
    event.key === "Dead" ||
    event.key === "Process" ||
    MODIFIER_KEYS.has(event.key) ||
    event.getModifierState?.("AltGraph") ||
    isField(origin(event));
function release(event) {
    const field = focused();
    if (event.key !== "Escape" || passed(event) || field !== origin(event))
        return false;
    if (!isField(field) || modals().length > 0)
        return false;
    field.blur();
    return true;
}
function announce(state, presses, reason) {
    const detail = { state, presses: [...presses], ...(reason && { reason }) };
    document.dispatchEvent(new CustomEvent("keys-sequence", { detail }));
}
function end(reason) {
    if (!pending)
        return;
    clearTimeout(pending.timer);
    const { strings } = pending;
    pending = null;
    announce("end", strings, reason);
}
function fireEvent(binding, sequence) {
    const detail = {
        binding: normalize(binding.keys, { mac }),
        keys: sequence.map((press) => stringify(press)),
    };
    if (binding.entry)
        detail.label = binding.entry.label;
    return new CustomEvent("keys-fire", { bubbles: true, cancelable: true, detail });
}
function act(binding, event) {
    if (binding.entry)
        binding.entry.handler(event);
    else if (isField(binding.el))
        binding.el.focus();
    else {
        binding.el.focus({ preventScroll: true });
        binding.el.click();
    }
}
function fire({ binding, sequence }) {
    const event = fireEvent(binding, sequence);
    if ((binding.el ?? document).dispatchEvent(event))
        act(binding, event);
}
/** The bindings active were the dialog closed, each sequence listed once under the one it fires. */
export function bindings(dialog) {
    const current = settings();
    const seen = new Set();
    const listed = [];
    for (const binding of active({ ...current, enabled: true }, dialog)) {
        const sequences = binding.alternatives.filter((sequence) => {
            const key = stringify(sequence);
            if (seen.has(key))
                return false;
            seen.add(key);
            return true;
        });
        if (sequences.length === 0)
            continue;
        listed.push({
            keys: binding.keys,
            label: binding.entry?.label ?? null,
            element: binding.el ?? null,
            sequences,
            off: !current.enabled && sequences.every((sequence) => sequence.every(isCharacter)),
        });
    }
    return listed;
}
function onkey(event) {
    if (settling() || release(event) || silent(event))
        return;
    const presses = [...(pending?.presses ?? []), snapshot(event)];
    const n = presses.length;
    const current = settings();
    let complete = null;
    let longer = null;
    for (const binding of active(current)) {
        for (const sequence of binding.alternatives) {
            if (sequence.length < n || !presses.every((press, i) => matches(sequence[i], press))) {
                continue;
            }
            if (sequence.length === n)
                complete ??= { binding, sequence };
            else
                longer ??= { binding, sequence };
        }
    }
    const matched = complete ?? longer;
    if (!matched) {
        if (pending)
            end("dropped");
        return;
    }
    event.preventDefault();
    const strings = matched.sequence.slice(0, n).map((press) => stringify(press));
    if (!longer) {
        if (pending) {
            pending.strings = strings;
            end("fired");
        }
        fire(matched);
        return;
    }
    const started = !pending;
    if (pending)
        clearTimeout(pending.timer);
    const next = { presses, strings, complete, timer: 0 };
    pending = next;
    next.timer = setTimeout(() => {
        end(next.complete ? "fired" : "timeout");
        if (next.complete)
            fire(next.complete);
    }, current.wait);
    announce(started ? "start" : "continue", strings);
}
function observe() {
    declare();
    addEventListener("storage", (event) => {
        if (event.key === STORAGE || event.key === null)
            declare();
    });
    new MutationObserver((records) => {
        for (const { target, attributeName, oldValue } of records) {
            const element = target;
            if (attributeName === "data-keys" &&
                oldValue !== null &&
                !element.hasAttribute("data-keys")) {
                element.removeAttribute("aria-keyshortcuts");
            }
        }
        declare();
    }).observe(document, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeOldValue: true,
        attributeFilter: ["data-keys"],
    });
}
if (!store.listening) {
    store.listening = true;
    document.addEventListener("keydown", onkey);
    document.addEventListener("compositionend", oncompositionend, true);
    observe();
}
if (tracking)
    document.addEventListener("focusin", onfocusin, true);
