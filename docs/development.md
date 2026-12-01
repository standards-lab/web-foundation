# Development

Tasks run through [mise](https://mise.jdx.dev):

```
mise run install      # the pinned tools and node_modules; reads the network
mise run check        # the linters (lint-context and lint-references too), the type-checks, the build, and the unit and browser tiers; reads no network
mise run build        # src/ into dist/
mise run examples     # serve the example pages on dist/
mise run screenshots  # capture the example pages light and dark, shown inline in kitty
mise run currency     # report every tool, package, action pin, and tooling tag behind its latest; reads the network
```

The example pages, in `examples/`:

- `tools.html`: every tool class, and the elements rules the foundation adds to v0.7.0: disabled
  fields, progress and meter.
- `profiles.html`: the tools page switched through every profile.
- `specimen.html`: each color profile light and dark, beside its backup from `examples/backups/`
  ([backups.md](backups.md)).
- `theme.html`: the stored choice on `page-full.css`, switched by the page's own selects.
- `unit.html`: `page.css` with the GitHub unit.
- `keys.html`: bindings, and a help dialog the page fills from `bindings()`.
- `format.html`: each Intl formatter on sample values, and `tryFormatJson` on JSON samples.
- `hooks.html`: the five color hooks, at their fallbacks and overridden.
- `utilities.html`: each utility class the foundation adds to v0.7.0's, and the motion sheet.
- `dialogs.html`: Help and Settings glyph buttons opening a `.dialog-fit` and a `.dialog-wide`
  dialog, and two column dialogs: a record whose fields scroll in a `.dialog-body` between its
  header and its `.dialog-actions`, inside one `<form>`, and a changes dialog whose body holds two
  `.scroll-frame` lists.
- `app.html`: an application page, `body.page-app`, whose `main` holds one `.fixed-rows` on the
  full lines: a `.scroll-frame` workspace between a fixed lede and a fixed status line.
- `prose.html`: a reading page, `body.page-prose`.

The application and reading pages take their layout from `layout.css`, each with Help and
Settings in its header's actions; every other page links `examples.css`, an `examples` layer of
its own that lays out the column and its sections. `mise run examples` serves the repository on the
loopback address and prints each page's URL; the pages load `dist/`, which the task builds first.

`mise run screenshots` captures the tools page, the hooks page, the utilities page with its motion
held midway and under reduced motion, the dialogs page at 390px and wide with the Help hint shown
and each dialog open, the application page's screen and the reading page whole at 390px and wide,
the formatters page, and the specimen narrowed to the color profile and its backup, each light and
dark, on `page-full.css`. It runs the `web-screenshots` bin of
[web-tooling](https://github.com/standards-lab/web-tooling), the devDependency the browser tier's
driver and server also come from, over the capture description in
`scripts/screenshots.config.ts`, and passes its arguments on. With none it captures the default
profile; `--palette`, `--space`, and `--type` choose a profile, and `--all` captures every color
and compact and sans. `--output directory --dir <path>` writes the files instead of showing them
in kitty; `mise run screenshots -- --help` lists the other flags, and web-tooling's
[docs/screenshots.md](https://github.com/standards-lab/web-tooling/blob/main/docs/screenshots.md)
documents them. The check runs neither `examples` nor `screenshots`.

`mise run screenshots` is `raw`: mise pipes a task's output when the task has dependencies, and
kitty's inline images need the terminal. Its arguments follow the capture description, with or
without a leading `--`.

The check lints with ESLint, Prettier, shellcheck, actionlint, and the pinned marathon release's
lint-context and lint-references. actionlint also runs the pinned shellcheck on each workflow's
`run:` blocks. [lint.md](lint.md) gives the ESLint rules, and [testing.md](testing.md) explains why
the tests measure as they do. CI runs `mise run install` and the check on each pull request to main
and each push to it, first allowing unprivileged user namespaces, which the Ubuntu runner refuses
and the browser tier's network namespace needs.

`mise-tasks/check` runs the step scripts in `scripts/check/` in turn (the linters, the source
type-check, the build, then the steps that read `dist/`) and stops at the first that fails. Under
`MISE_ENV=agent`, which the Claude settings set, `mise.agent.toml` adds a `check:<step>` task in
`.agent/mise-tasks/check/` for each step script, so an agent runs one step alone; a step that reads
`dist/` depends on `build`.

## How the toolchain is configured

- **No task installs a tool.** `task.run_auto_install` is off, so a missing tool fails its task,
  and `scripts/preflight.sh`, which each step of the check, the build, and the screenshots task
  run, names `mise run install`, the one task that reads the network besides `currency`.
- **chrome-headless-shell has no published checksum.** Chrome for Testing publishes none, so each
  bump takes the sha256 and size from the download by hand. mise caches downloads by checksum: a
  version bumped without its own sha256 installs the old build, and the preflight fails naming the
  pin.
- **pnpm's settings** are in `pnpm-workspace.yaml`; the repository is one package, so it lists no
  packages. unrs-resolver, under eslint-plugin-import-x and eslint-import-resolver-typescript, has a
  postinstall that fetches its native binding when the optional dependency holding it is missing;
  pnpm installs that dependency, so the script isn't run. `minimumReleaseAge: 0` is Web Elemental's
  [narrowing](https://github.com/standards-lab/architecture/blob/main/standards/web-elemental/principles/packages-and-releases.md#pins)
  of rolling currency's [Why a release installs the day it
  ships](https://github.com/standards-lab/architecture/blob/main/principles/rolling-currency.md#why-a-release-installs-the-day-it-ships).
- **`tsconfig.json` is the build**, src/ into dist/: tsc emits each module's `.js` and `.d.ts`,
  and the check's source type-check checks the same sources with `--noEmit`. `lib` is es2025 for
  `Intl.DurationFormat`'s types, which `src/format.ts` uses.
- **`tsconfig.test.json` is the suite's type check**, the check's test type-check: the tests and
  their helpers, which node runs under its type stripping, `scripts/screenshots.config.ts`, which
  the tooling's bin runs the same way, and any TypeScript in `.agent/`, leaving out
  `.agent/state/`, checked against `dist/` as a consumer's code is and never emitted. `allowJs`
  reads the browser tier's in-page `support/` module, which stays `.js` because the server sends
  it as written. ESLint and Prettier check `.agent/` too, and the shell step shellchecks the shell
  scripts there and the file tasks beside `scripts/`.
- **Prettier formats the code, the JSON, and the stylesheets only.** Its default run would also
  rewrite the Markdown, the YAML, and `pnpm-lock.yaml`, so `.prettierignore` ignores every file,
  then lets back every directory and the code, JSON, and CSS files. Prettier also skips what
  `.gitignore` lists.
- **Currency** runs mise at its error log level, since mise warns on every run that a GitHub
  release has no assets. It checks a `github:` devDependency, such as web-tooling, which is pinned
  to a release tag the npm registry doesn't hold, against its repository's latest release. It
  holds typescript to the newest version typescript-eslint's peer range accepts.
