# web-foundation standards

The judgement calls the standards-reviewer applies to web-foundation, beyond what `mise run check`
enforces: each one line, with a pointer to the architecture page that applies where one does.
web-foundation is a Web Elemental member (`architecture/standards/web-elemental/README.md`).

The architecture pages that apply, in the architecture repository:

- `architecture/principles/minimal-footprint.md`: no runtime dependency, and each devDependency
  deliberate; a consumer installs the tag with no build step.
- `architecture/principles/rolling-currency.md`: every tool, package, and action pin explicit and
  at its latest.
- `architecture/principles/independent-releases.md`: the package releases on its own tags.
- `architecture/principles/downward-dependencies.md`: the foundation is the bottom layer, and
  imports nothing above it.
- `architecture/principles/validation-first.md`: a stored preference, a key binding, and a
  profile name are checked before they are applied.
- `architecture/principles/comments.md`: the five kinds of comment.
- `architecture/principles/agent-separation.md`: the agent area in `.agent/`, the task layout in
  `mise-tasks/` and `.agent/mise-tasks/`, the agent profile in `mise.agent.toml`, and
  `MISE_ENV=agent` in the Claude settings' `env`.
- `architecture/standards/web-elemental/principles/stable-layout.md`: nothing shifts layout, and the
  no-wrap utilities keep a value from breaking inside itself.
- `architecture/standards/web-elemental/principles/app-keys.md`: the keys family gives the app the
  means to bind; the foundation binds no key itself.
- `architecture/standards/web-elemental/principles/dialog-focus.md`: `dialog.css` styles the
  focused heading an informational dialog opens on.
- `architecture/standards/web-elemental/principles/scroll-regions.md`: `page-app`'s `main`,
  `.fixed-rows` around `.scroll-frame`, and the dialog's scrolling body are its regions.

## Design

- spike-html-design v0.7.0 is the frozen visual reference: native elements keep its styling, and
  the tool classes and the space and type profiles render as they do there. Six deliberate
  exceptions: the color profiles' values follow their upstream themes, not v0.7.0's palettes,
  because a theme a reader recognises should look as its authors made it; native `progress` takes
  `--color-accent`, magenta by default, where v0.7.0's takes the interaction color, because
  progress reports state rather than inviting interaction; only a modal dialog's backdrop is
  veiled, where v0.7.0 veils every top-layer backdrop, because a popover or a fullscreen element
  covers nothing it should shade; a disabled text field, select or textarea takes the `--border`
  boundary, the `--bg-1` surface and `--fg-2` text with no hover change, where v0.7.0's keeps the
  enabled look, because a form that disables a field must show it; `progress` and `meter` paint
  their track on `--bg-2` in both schemes, and `progress` its fill, or an indeterminate one's
  sweeping segment, in `--color-accent`, where v0.7.0's keep chromium's native bar, because
  chromium's styled track is near white in a dark scheme; and a one-line `select` is
  `--control-block-size` tall, where v0.7.0's is a pixel off the field and button beside it,
  because chromium locks a select's line-height to normal.
- What v0.7.0 lacks has no reference there, so it departs from nothing: the success, warning and
  danger hooks, the control, focus and tint tokens, the classes `utilities.css` holds beyond
  v0.7.0's, and the opt-in `glyph-button.css`, `dialog.css`, `layout.css` and `motion.css`.
  The architect's design review holds its look.
- A sheet is finished in every profile the baseline carries, light and dark.
- Focus is always visible, and motion is brief and honours reduced motion.
- Density, alignment, and spacing in the tool sheets come from the tokens, never a literal.
- A visual change's session brief carries its screenshots per profile (`mise run screenshots
  --all`); the architect's acceptance is the design review, and a passing check alone doesn't ship
  one.
- The baseline is open for extension, closed for modification: a consumer extends it in its own
  layers, and a new profile joins as a unit beside the built-in ones.
- Page layout is the foundation's opt-in layout sheet or the consumer's own: no other foundation
  sheet sets a page column, gutters, or section spacing; `layout.css`'s two page types set them
  where a page links it, and the example pages that don't link it take theirs from their own
  layer, `examples/examples.css`.

## Conformance

- A profile an extension package ships, in any facet, must pass `check(facet, name)` from
  `./conformance.js`. The contract is that facet's rules in `RULES`, and nothing more.

## Package

- The package is `@standards-lab/web-foundation`, the bottom layer of the web client stack, and
  the tool sheets stay in it.
- It declares no runtime dependency: the foundation is the platform alone
  (`architecture/principles/minimal-footprint.md`).
- Its releases, `dist/`, and pins follow
  `architecture/standards/web-elemental/principles/packages-and-releases.md`.

## Code

- A module header documents the public contract, what the module provides and promises, with no
  reasoning; each export carries a one-line doc comment. A sheet's CSS custom properties, classes,
  and layers are its exports, and each carries its comment.
- Sources use `.ts` relative specifiers, which tsc rewrites; handwritten `.d.ts` keep `.js`.
- Tests are TypeScript run under Node's type stripping, erasable syntax only, type-checked by
  `tsconfig.test.json`; browser-served fixtures stay `.js`.
- A lazy load uses a literal `import()`.
- The browser tier tests `dist/`, and no server transforms what it serves.
- A one-line task stays inline in `mise.toml`, a multi-line one is a file task in `mise-tasks/`,
  and the check's steps are scripts in `scripts/check/`, which `mise-tasks/check` runs in order
  and each agent task in `.agent/mise-tasks/check/` wraps
  (`architecture/principles/agent-separation.md`).
