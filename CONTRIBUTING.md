# Contributing

This repository holds the documentation site of [Sysora](https://github.com/cspatric/sysora) and an MCP server that serves the same documentation to AI agents. Contributions to the site, the server, the translations and the brand are welcome. A mistake in the text of a synced page belongs to the Sysora repository, because the pages are copied from there.

## Language

The code, the documentation, the commit messages and the issues are written in **English**. The translations under `translations/` are the exception, and they are content, not code. The code has no comments, see [Rules that review enforces](#rules-that-review-enforces).

## Development

### Toolchain

- **Node.** 22.18 or newer, because the MCP server and the brand generator run TypeScript directly and Node strips the types by itself from that version on. `.nvmrc` selects Node 22, and CI runs Node 22 and 24.
- **TypeScript.** The compiler options in `tsconfig.json` are strict, and they include `noUncheckedIndexedAccess` and `erasableSyntaxOnly`. The second one rejects syntax that needs a transform, such as enums, namespaces and parameter properties, because Node cannot run it.
- **Chrome.** Only `npm run brand:png` needs it.

```console
$ npm ci
$ npm run dev
```

### Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Starts the Vite dev server on http://localhost:5173, which also serves the MCP endpoint at `/mcp` |
| `npm run build` | Typechecks, builds into `dist/`, then writes one page per route, `404.html`, `robots.txt` and `sitemap.xml` |
| `npm run preview` | Serves `dist/` |
| `npm run typecheck` | `tsc --noEmit` over `src`, `mcp`, `seo` and `vite.config.ts` |
| `npm run lint` | ESLint over the site, the MCP server, the build step and the scripts |
| `npm test` | Vitest: unit tests and end to end tests of the MCP server over stdio and over HTTP |
| `npm run sync -- <path> [ref]` | Refreshes `content/` from a Sysora checkout |
| `npm run brand` | Regenerates the SVG brand files and `src/brand/wordmark.ts` |
| `npm run brand:png` | Renders the PNG brand files with headless Chrome |
| `npm run mcp` | Starts the MCP server on stdio |
| `npm run mcp:http` | Starts the MCP server on http://127.0.0.1:8787/mcp |

Run `npm run typecheck`, `npm run lint` and `npm test` before you open a pull request, and `npm run build` when you touch the toolchain, the styles or the routes. CI runs the same four commands in `.github/workflows/ci.yml`.

### Rules that the tooling enforces

- **Strict types.** No `any`, and an indexed access is `T | undefined` until it is checked.
- **Lint.** ESLint with the recommended rules of `@eslint/js` and `typescript-eslint`, and the React hooks rules for the site.
- **Anchors in translations.** A translated page keeps the heading ids, the number of code blocks and the file name of the English page.
- **Navigation.** Every synced page has a place in `src/content/navigation.ts`, and every route is unique.
- **Brand files.** Every file in `public/` that the generator owns equals its output.
- **Page descriptions.** A description is at most 160 characters, and the ones written in `src/i18n/descriptions.ts` name existing routes in all three languages. After a build, every page has one title, one description and one canonical address.

### Rules that review enforces

No tool checks these, so a reviewer will.

- **No comments in code.** Names and types say what the code does. A reason belongs in the commit message or in the README.
- **No borders and no shadows.** Surfaces are told apart by fill, space and type. A new component takes the `--glass*` fills, and a stronger fill is the way to emphasize it. The focus ring is the only outline.
- **Library-grade structure.** Logic that does not draw anything lives in `src/lib` as small typed functions with tests, and components stay thin. A function that the MCP server needs too lives where both can import it, which is why `mcp/` imports from `src/lib` and `src/content`.
- **Strict content rules.** An external id, such as a video id, is validated before it reaches an address or an iframe.
- **Few dependencies.** Add one only when it earns its place, and record why in the commit message. A tool that only a script uses is a dev dependency.
- **No network.** The site requests nothing outside its own files except the star count from `api.github.com` and the video player that a visitor starts, and the MCP server makes no outgoing network call and listens only when it starts with `--http` or runs inside the dev server. A change that adds a request or opens a port needs a reason in the pull request, and it updates [SECURITY.md](SECURITY.md).

## Updating the content

`content/` is generated, and nothing in it is written by hand.

1. Make sure the Sysora checkout is current: `git -C ../sysora fetch`.
2. `npm run sync -- ../sysora origin/main`. Use a ref, so that drafts in the working tree never reach the site.
3. `npm test`. When the navigation test fails because a new page has no place, add the page to the right section of `specsFor` in `src/content/navigation.ts`, and give it a label in `sections` and `pages` of `src/i18n/messages.ts` for Portuguese and Spanish.
4. Run `npm run translations -- status` to list the translations that lag behind the English pages. Update them, run `check` on each, and run `stamp` so that `status` clears.
5. When a page that has a description in `src/i18n/descriptions.ts` changed in meaning, update that description in all three languages.
6. When the commands in `mcp/install.ts` depend on something that changed, such as a release asset name or the npm packages, check them against the real thing and update `mcp/install.test.ts`.
7. Commit the sync alone, with `docs(content): sync Sysora <version> at <commit>` as the title.

## Translations

`translations/<lang>/<source path>` replaces a synced page. `pt` is Brazilian Portuguese and `es` is Latin American Spanish. To add a language, add it to `src/i18n/locales.ts` and `src/i18n/messages.ts`, then add the files.

A translated page follows these rules:

- **Same structure.** Keep every heading, in the same order and at the same level, and give each the id of the English one, written as `## Título {#english-id}`. Keep every table, list and quote, and add or drop nothing. `npm run translations -- source <page>` prints the English page with the ids already attached.
- **Code stays.** A code block is copied byte for byte, comments included. In a `mermaid` diagram only the text of the labels is translated, and node ids, keywords and arrows stay. Inline code, file names, commands, link targets and URLs stay too.
- **Plain prose.** Translate the meaning, with short, direct sentences in the register of the English page. Add no notes of your own.
- **Terms.** Follow `translations/glossary.txt`. The labels `Conceptual`, `Target`, `Illustrative` and `Verify` stay in English, because the documentation defines them under those names.
- **Numbers.** A measurement gets a decimal comma in prose and in tables, as in `0,03%`. Versions, identifiers, dates and anything in code keep the dot.

`npm run translations -- check <lang> <page>` reports a change in the headings or their ids, in a code block, in the structure of a diagram, in a table, in a link target or in inline code, a translation much shorter than the original, and prose left in English. `status` lists the pages that are missing, out of date or without an English page, and `stamp <lang> <page>` records the English text that a translation was made from, so that `status` can tell when it falls behind. `src/i18n/translations.test.ts` fails when the anchors, the code blocks or the file name of a page change.

## Changing the brand

Edit `src/brand/mark.ts` or the layout constants in `src/brand/assets.ts`, run `npm run brand`, and commit the regenerated files together with the change. When the mark changed, run `npm run brand:png` too. The wordmark outline in `src/brand/wordmark.ts` comes from Instrument Sans SemiBold, and `npm run brand` rebuilds it from the font in `node_modules`.

## Commit messages

This project uses [Conventional Commits](https://www.conventionalcommits.org/).

```text
<type>(<optional scope>): <short summary in the imperative mood>

<optional body explaining what and why, wrapped at ~72 columns>
```

- Summary: imperative mood, lower case after the type, no trailing period, at most 72 characters.
- One logical change per commit, and every commit leaves the typecheck, the lint and the tests passing.

| Type | Use for |
|---|---|
| `feat` | A new feature of the site or the MCP server |
| `fix` | A bug fix |
| `docs` | Documentation only, and the synced content |
| `refactor` | A change that neither fixes a bug nor adds a feature |
| `perf` | A performance improvement |
| `test` | Adding or fixing tests |
| `build` | The build system and dependencies |
| `ci` | CI configuration |
| `chore` | Maintenance that does not fit elsewhere |

Scopes in use: `content`, `sync`, `lib`, `i18n`, `site`, `viz`, `video`, `brand`, `mcp`, `deps` and `github`.

Examples:

```text
docs(content): sync Sysora 0.1.0-alpha.3 at c7cb8f4
feat(site): add a language switcher
fix(mcp): refuse paths outside the document set
```

## Conduct

Everyone who takes part follows the [code of conduct](CODE_OF_CONDUCT.md).

## License

This project is licensed under [Apache-2.0](LICENSE). Unless you state otherwise, any contribution you submit is licensed under the same terms (section 5 of the license). Record the license of any font, image or dependency you add.

## Safety

Do not add code or documentation that normalizes privileged actions, package publishing or external data upload without explicit authorization. Do not commit traces, logs, host names, addresses or keys from a real machine, not even in a test fixture. To report a vulnerability, follow [SECURITY.md](SECURITY.md) and do not open a public issue.
