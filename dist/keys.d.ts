import type { Sequence } from "./keys-grammar.ts";
type Handler = (event: CustomEvent<FireDetail>) => void;
/** A `register` binding, as the store holds it. */
export interface Registered {
    keys: string;
    label: string;
    handler: Handler;
}
/** The store, public API: the registered bindings, the default wait in ms, and the listener flag. */
export interface Store {
    registered: Registered[];
    wait: number;
    listening: boolean;
}
/**
 * The reader's settings in effect. Turning keys off silences character keys alone, never a
 * combination with Control, Alt, or Meta (WCAG 2.1.4).
 */
export interface Settings {
    enabled: boolean;
    wait: number;
}
/** A change to the reader's settings; null removes a setting. */
export type SettingsChange = {
    [name in keyof Settings]?: Settings[name] | null;
};
/** keys-fire's detail: the binding's normal string, the presses that fired it, and its label. */
export interface FireDetail {
    binding: string | null;
    keys: string[];
    label?: string;
}
/** keys-sequence's detail: the sequence's state, its presses so far, and why it ended. */
export interface SequenceDetail {
    state: "start" | "continue" | "end";
    presses: string[];
    reason?: "fired" | "timeout" | "dropped";
}
/** A binding as bindings() lists it, for a page's own help to show. */
export interface Listed {
    keys: string;
    label: string | null;
    element: HTMLElement | null;
    sequences: Sequence[];
    off: boolean;
}
/** Binds keys to a handler with no element; returns a function that removes this binding. */
export declare function register(keys: string, label: string, handler: Handler): () => void;
/** The waits between presses, in ms, a reader can pick. */
export declare const WAITS: readonly [1000, 1500, 3000, 5000];
/** The settings in effect: the reader's where stored and valid, else the defaults. */
export declare function settings(): Settings;
/**
 * Stores the reader's change, a default or null removing a setting, and returns the settings; where
 * storage is blocked the change is lost.
 */
export declare function changeSettings(change: SettingsChange): Settings;
/** The bindings active were the dialog closed, each sequence listed once under the one it fires. */
export declare function bindings(dialog: Element | null): Listed[];
export {};
