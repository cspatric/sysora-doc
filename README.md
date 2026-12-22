<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/sysora-logo-on-dark.svg" />
    <img alt="Sysora" src="public/brand/sysora-logo-on-light.svg" height="56" />
  </picture>
</p>

# Sysora docs

[![ci](https://github.com/cspatric/sysora-doc/actions/workflows/ci.yml/badge.svg)](https://github.com/cspatric/sysora-doc/actions/workflows/ci.yml)

The documentation site of [Sysora](https://github.com/cspatric/sysora), and an MCP server that lets AI agents in other projects read the same documentation and install Sysora correctly.

- **Site.** React, Vite and TypeScript. A landing page at `/` and the documentation under `/docs`, a header with the GitHub star count, a sidebar, a table of contents that follows the scroll, full text search, a pure black theme set in Geist and Geist Mono, a three-dimensional vector space of pods, a prompt that lets an AI agent set Sysora up, a spider that walks the page, an optional presentation video, a panel that shows how to connect an AI agent to the documentation, three interface languages, Mermaid diagrams, highlighted code with copy buttons and previous and next links.
- **MCP server.** Four read-only tools, one resource per page and one prompt, served over stdio or over streamable HTTP from the same synced content.

Both are generated from the markdown that is committed in the Sysora repository. Nothing in `content/` is written by hand. Translations live apart, in `translations/`. The Sysora commit that the content comes from is in `content/manifest.json`.

## Run the site

Needs Node 22.18 or newer, and `.nvmrc` selects Node 22.

```console
$ git clone https://github.com/cspatric/sysora-doc.git
$ cd sysora-doc
$ npm ci
$ npm run dev
```

The dev server listens on http://localhost:5173, and it serves the MCP endpoint at http://localhost:5173/mcp. Other scripts:

| Script | What it does |
|---|---|
| `npm run build` | Typechecks, builds into `dist/`, then writes one page per route, `404.html`, `robots.txt` and `sitemap.xml` |
| `npm run preview` | Serves `dist/` |
| `npm run typecheck` | Runs `tsc --noEmit` over the site, the MCP server and the build step |
| `npm run lint` | Runs ESLint |
| `npm test` | Runs the unit tests and end to end tests of the MCP server over stdio and over HTTP |
| `npm run sync -- <path> [ref]` | Refreshes `content/` from a Sysora checkout |
| `npm run brand` | Regenerates the SVG brand files and the wordmark outline |
| `npm run brand:png` | Renders the PNG brand files with headless Chrome |
| `npm run mcp` | Starts the MCP server on stdio |
| `npm run mcp:http` | Starts the MCP server on http://127.0.0.1:8787/mcp |

CI runs the typecheck, the lint, the tests and the build on Node 22 and 24.

## Update the content

```console
$ npm run sync -- ../sysora
$ npm run sync -- ../sysora origin/main
```

The script reads one commit of the checkout with `git show`, `HEAD` unless you pass a ref, so uncommitted drafts never reach the site and the working tree is never touched. A ref such as `origin/main` publishes what is merged upstream even when the local checkout has not pulled it. The script copies the root readme, the changelog, the contributing guide, the security policy, everything under `docs/`, the readme of each crate and of the npm packages, the readme of each model pack under `models/`, and it writes `content/manifest.json` with the version, the license, the repository and the commit. `SYSORA_REPO` and `SYSORA_REF` can replace the two arguments.

Pages and the sidebar are derived from the manifest. Links between pages are resolved against the repository layout: a link to another synced page becomes a route, and a link to anything else, such as `Sysora.md` or `deploy/`, goes to the file on GitHub.

After a sync, run `npm test`. A page that has no place in `src/content/navigation.ts` fails the navigation test, so a new upstream document is never left in an unlabeled corner of the sidebar. [CONTRIBUTING.md](CONTRIBUTING.md#updating-the-content) lists the steps.

## Theme

Dark is the default and it is pure black, `oklch(0 0 0)`, with no wash of color behind the page. Light is white. Both share one green accent (`#00ac38`). The first visit opens the dark theme whatever the system prefers, and the header button stores the choice. All colors are tokens in `src/styles/tokens.css`.

Two typefaces carry the identity, and both are bundled, so no font comes from a third party: Geist (`--font-sans`, `--font-display`) for the name, the headlines and the text, and Geist Mono (`--font-mono`) for code, with ligatures off so that code reads as it is typed. Both are variable fonts from `@fontsource-variable`, whose packages split every script into its own file, so a browser fetches only the files that a page uses. Headlines are set large and tight, with a negative letter spacing, in the manner of the Vercel landing page, and a lead sentence is split into a strong part and a muted part.

Surfaces use a glass style: a translucent fill and a backdrop blur, with no borders and no shadows, so depth comes from the fill alone. The `--glass-*` tokens define the fills, and `src/styles/glass.css` applies the blur to the header, the search dialog and the mobile drawer. Buttons, chips, code, callouts, diagrams and the stripes of a table use the same fills, and the keyboard focus ring is the only outline left. The animated figure and the code blocks do not blur what is behind them, which keeps painting cheap and code legible. A browser without `backdrop-filter`, and a visitor who sets `prefers-reduced-transparency`, get the opaque `--glass-solid` fill instead.

Diagrams are drawn without gradients, shadows or outlines: the theme turns off the gradient, `src/lib/diagramStyle.ts` removes the outlines of nodes and clusters, and a rule in `src/styles/components.css` sets `filter: none` on every shape, which also covers the actors of a sequence diagram that Mermaid draws with a shadow. A node that carries its own fill, as the `classDef` colors of the gap analysis do, gets the label color with the better contrast on it, so a pastel node reads in both themes.

The header stays in view on every page. It is transparent at the top of a page and turns to glass after the first pixels of scroll. The fill and the blur sit on a pseudo element that fades by itself, because a parent that faded would stop the blur from sampling the page behind it, and the text under the header would flash.

## Brand

The mark is a spider, the small agent that Sysora runs on every host: eight legs, an oval body and a green head, the point where the agent is looking now. The legs are four two-segment strokes mirrored around the vertical axis, so the geometry is a short function in `src/brand/mark.ts`, and every file below is generated from it:

| File | Use |
|---|---|
| `public/favicon.svg` | The browser tab icon. It follows the system color scheme |
| `public/brand/sysora-mark-on-light.svg`, `sysora-mark-on-dark.svg` | The mark alone, for light and for dark backgrounds |
| `public/brand/sysora-logo-on-light.svg`, `sysora-logo-on-dark.svg` | The mark and the wordmark. The wordmark is outlined from Geist SemiBold, the typeface of the site header, so it needs no font |
| `public/brand/sysora-icon.svg`, `sysora-icon-square.svg` | The mark on a black tile, rounded for avatars and square for app icons |
| `public/apple-touch-icon.png`, `public/favicon-32.png` | The raster icons that `index.html` links |
| `public/brand/social-preview.png` | 1280×640 on pure black, for the social preview in the repository settings |

`npm run brand` rewrites the SVG files and `src/brand/wordmark.ts`, and `npm test` fails when a file in `public/` no longer matches the generator. `npm run brand:png` renders the PNG files from the HTML in `scripts/brand/` and needs Chrome, or the browser in `CHROME`.

Keep a clear space around the logo equal to the diameter of the green point, and do not draw the mark smaller than 16 pixels. The green is `#00ac38` on white and `#00c444` on black. Do not recolor the point, stretch the mark or put the wordmark in another typeface.

## Routes

The landing page and the documentation are two pages with their own layout.

| Route | Page |
|---|---|
| `/` | The landing page |
| `/docs` | The overview: the Sysora readme without its status callout (`src/lib/statusCallout.ts`), while the MCP server still serves the whole readme |
| `/docs/<page>` | Every other page, such as `/docs/cli`, `/docs/architecture` and `/docs/crates/agent` |

A language puts its prefix in front: `/pt`, `/pt/docs/cli`, `/es/docs/cli`. The route of a page comes from its synced file, so `docs/README.md` is `/docs/documentation`, `SECURITY.md` is `/docs/security-policy` and `packages/npm/README.md` is `/docs/packages/npm` (`routeFor` in `src/content/navigation.ts`). An address from before the split, such as `/cli`, redirects to its place under `/docs` and keeps the query and the hash (`legacyPath` in the same file), and the MCP server resolves the same old addresses.

## Landing page

`src/components/Landing.tsx` is a hero followed by the sections that make the case for Sysora, with no sidebar:

1. **Hero.** The headline, the setup prompt bar, two buttons, *Get started* and *Read the docs*, the version and the figure. *Get started* opens the quick start at `/docs#quick-start` and *Read the docs* opens `/docs`.
2. **Showcase.** The presentation video, when there is one, and how to connect an AI agent: one tab per client and one command to copy. Both are centered, the video above the connect panel, and neither sits in a card. The *MCP* link of the header jumps to it, at `/#connect`.
3. **Numbers.** Collectors, metrics, default rules, the size of the model pack and the resident memory, in one small centered row. The values are in `src/config/facts.ts`, and `facts.test.ts` fails when the synced readme stops saying the same thing.
4. **How it works.** Observe, detect and explain, in three short steps.
5. **Small models.** The three models of the trained pack as three small agents, each with a spider mark, its domain, the window it reads and its size, and a trace of its signal that draws itself when the section enters the viewport. A dot marks when the model flags the fault and another when the default rules do, at the median delays of the model card (`src/config/nano.ts`, kept in step with `content/models/sysora-trained/README.md` by `nano.test.ts`). The curves are schematic: `src/lib/agentTrace.ts` draws one point per round from a fixed seed, so the shapes are an illustration and only the delays are measured, in the Lab. The page says "Lab evidence only", and the accessible text of each trace says that it is schematic.
6. **What comes next.** The micro-agents that observe on one side and a larger agent that explains and fixes on the other, with the evidence flowing one way and an approved fix flowing back through a gate (`src/components/FutureAgent.tsx`, `src/styles/future.css`). Each side says in plain words whether it is built today or planned: the observers exist, the agent and its fixes do not, and the page says so. Three short benefits follow, and a row of the dashboards that can read the JSON lines. The compatibility is by format: nothing in v0.1 exports to Grafana, Elastic or Datadog, so the text says to ship the lines with the log tool the reader already runs, and it marks the native OpenTelemetry sink as planned.
7. **Principles.** Local-first and read-only.
8. **Closing.** The setup prompt bar again, with its preview opening upward, and the two buttons.

Every page, the landing and the documentation, ends with `src/components/Footer.tsx`: the mark and one line about Sysora, then three columns of links (documentation, project and community) and the license and version. The GitHub link in the community column shows the same live star count as the header, through the same counter, so it adds no request. The text is under `footer` in `src/i18n/messages.ts`.

The text of sections 3 to 8 is in `src/i18n/messages.ts` under `pitch`, in English, Portuguese and Spanish, and the sections are in `src/components/Pitch.tsx`, `src/components/FutureAgent.tsx` and their stylesheets.

The sections below the hero appear as they enter the viewport. `src/hooks/useReveal.ts` marks a `.reveal` element as visible the first time it crosses the viewport, and its `.reveal-item` children fade in one after the other, spaced by the `--i` custom property (`src/styles/reveal.css`). Nothing is hidden or moved for a visitor who asks for reduced motion.

The four marks of the dashboards row (Grafana, Elastic, Datadog and OpenTelemetry) are in `src/config/dashboards.ts`, copied from the CC0 licensed Simple Icons, and they belong to their owners. They only name the tools whose pipelines can read the JSON lines.

The header (`src/components/Header.tsx` and `src/styles/header.css`) is one bar for both kinds of page: the mark and the name, then Docs, Command line, Roadmap and MCP, the language, the theme and the GitHub button. The documentation pages add the search and the menu button of the sidebar, and they drop the language switcher on narrow screens, because the drawer carries one.

## GitHub stars

The GitHub button shows the star count of `repository` in `content/manifest.json`. The number is not part of the build. The visitor's browser asks `https://api.github.com/repos/<owner>/<name>`, keeps the answer in `localStorage` for five minutes and asks again after that, and when the repository endpoint is rate limited (60 requests an hour per address, which a shared network can use up) it asks the search endpoint, which has its own limit, also when the tab regains focus (`src/lib/stars.ts` and `src/hooks/useStars.ts`, with the tests). When a request fails, the button keeps the last known number and tries again after two minutes, and when there is no number at all it shows its label alone.

This is the one request that the site makes to a third party without a click from the visitor, so [SECURITY.md](SECURITY.md) lists it, and a host that sets a Content Security Policy must allow `https://api.github.com` in `connect-src`.

## Setup prompt

The bar in the hero copies a prompt that an AI agent can follow to install Sysora on the visitor's Linux machine, and a toggle shows the text before it is copied. `buildSetupPrompt` in `src/lib/setupPrompt.ts` writes it from `content/manifest.json`, so the version and the repository are never typed twice: download the release tarball and its checksum for `$(uname -m)`, check the checksum, unpack it, run `sysora doctor` and `sysora init --non-interactive`, start the agent and show its status. The prompt tells the agent to work in a new folder, to stop when a step fails, and to ask before it uses `sudo`, installs a service or changes anything outside that folder, `~/.config/sysora` and `~/.local/state/sysora`.

It points at the release and not at npm, because the `next` dist-tag can be older than the documented version. `mcp/install.test.ts` checks that the prompt and the `release-binary` guide of the MCP server give the same address and the same checksum step. The sentences are translated and the commands are the same in every language.

The three round marks in the bar are the logos of Claude, Gemini and ChatGPT. Their paths are in `src/config/agents.ts`, copied from the MIT licensed `@lobehub/icons-static-svg`, and the marks belong to their owners. They only say which assistants the prompt is written for, and any agent that runs shell commands can follow it. They keep their own colors and overlap at rest, and the group spreads when the pointer enters it. On touch screens it stays spread.

## Hero figure

In the hero, the landing page draws the host as a three-dimensional vector space, like a technical drawing. The axes are `cpu`, `mem` and `io`, in percent, and six pods named like those of a cluster are points in it, each joined to the origin by its vector `v = (cpu, mem, io)`. A dashed box marks the normal range, the median of each axis plus or minus `z_w` scaled deviations, where the score is `z = (x − med) / (1.4826 · MAD)`, the one the anomaly detector of the agent uses. The figure writes the threshold as the symbol `z_w` and never as a number, because the agent uses different limits for different rules. It illustrates how the micro-agents see a host and is not measured data.

- **Time, not scroll.** The figure moves by itself and ignores the scroll. A cycle of 14 s (`src/lib/fleet.ts`) is 3 s of quiet, 5 s in which one pod drifts out of the box, 3 s in which it stays out, 1.2 s in which it returns or is killed and 1.8 s of rest, while the camera sways slowly around the figure (`src/lib/sway.ts`). The clock only advances while the figure is on screen and the tab is visible, and `prefers-reduced-motion` shows one settled frame, in the middle of the hold.
- **Incidents.** One incident per cycle, in turn: a memory leak in `worker` that ends in an `OOMKilled` restart, after which the pod comes back under a new name, as a stateless pod does; a cpu surge in `api`; an io burst in `pg-1`. A pod counts as flagged while its score on the worst axis is at least `z_w`, and then its vector, its cube and the face of the box that it crossed turn green, a trail fades behind it and a label gives its name and its score, for example `mem z +5.0`.
- **Space.** The drawing is on the 2D canvas, projected through the camera of `src/lib/camera.ts`, so no WebGL is needed: the floor grid and the axes with their marks (`src/viz/grid.ts`), the box (`src/viz/band.ts`), and the cubes, vectors, trails, rings and projections (`src/viz/pods.ts`). The camera fits the floor, the axes and the peaks for every pose of the sway, so the figure stays inside its area. The figure has its own light green, set by the `--viz-*` tokens on `.viz-stage` in `src/styles/landing.css`, so the accent of the rest of the page is untouched.
- **Labels.** Each label is placed by `src/viz/tag.ts`, which scores eight positions, on either side of the pod, above or below it, near or far, against what is on the screen (`src/viz/obstacles.ts`: the pods, their vectors, the axes and their names, the marks, the lit edges and the labels placed before it) and keeps the position of the previous frame unless another one is clearly better. A mark of an axis that a projection is read off is left unlabelled.
- **Floating math.** The vector, its norm, the score, the flag rule and a live readout of the round, the pods and the flagged ones float over the figure.
- **Interaction.** Moving the pointer over a pod shows its label with its readings and its projections onto the axes. Without the pointer, a label names one calm pod at a time.
- **Code.** The fleet, the pods and the incidents are in `src/lib/fleet.ts`, the frame of the world in `src/lib/world.ts`, the cube in `src/lib/cube.ts`, the camera in `src/lib/camera.ts` and `src/lib/sway.ts`, all with tests. The drawing is in `src/viz/`, and the text of the figure is in `src/i18n/messages.ts`.

## The spider on the page

One spider walks over the whole page, text included, as an easter egg (`src/components/SpiderCrawler.tsx`, `src/viz/crawlerStage.ts` and the state machine in `src/lib/crawler.ts`). It is the same spider for as long as it is left alone: it wanders from waypoint to waypoint, stops to look around, and scurries when the page is scrolled. It never fades out and it does not flee from the pointer.

A click on the spider makes it hop, spin and fall off the bottom of the screen. Between 7 and 15 seconds later, another spider walks in from a random edge. Only the body of the spider catches the pointer, so the text under it stays clickable. The spider is hidden for `prefers-reduced-motion` and in print, and it pauses with the tab.

## Presentation video

The showcase of the landing page shows the presentation video above the connect panel once a video is set in `src/config/video.ts`. Until then the page shows nothing in its place:

```ts
export const presentationVideo: PresentationVideo | null = {
  default: { type: 'youtube', id: 'VIDEO_ID' },
}
```

| `type` | Fields | Notes |
|---|---|---|
| `file` | `src`, `poster`, `captions` | A `<video>` element. Put the file in `public/video/` and use `/video/intro.mp4` |
| `youtube` | `id`, `start` | Loads `youtube-nocookie.com` only after the visitor clicks play |
| `vimeo` | `id`, `hash` | Loads the player with `dnt=1` |

A different video per language goes in `byLocale`, and any language without one falls back to `default`:

```ts
export const presentationVideo: PresentationVideo | null = {
  default: { type: 'file', src: '/video/intro-en.mp4', poster: '/video/intro-en.jpg' },
  byLocale: {
    pt: { type: 'file', src: '/video/intro-pt.mp4', poster: '/video/intro-pt.jpg' },
  },
}
```

Set it to `null` to take the video off the page. Video ids are validated before an iframe is built.

## Architecture diagrams

The overview, the agent round and the failure behavior of the architecture page are tall in the Sysora source, so the site draws them sideways (`src/lib/diagrams.ts`): the overview as three planes, the round as four bands that loop back to the first, and the failure behavior as a left-to-right chart. The layout is chosen by the arrows of the source chart, so a diagram that changes upstream is drawn as written until the layout is updated, and the labels come from the page that is shown, so the translations flow through. The names of the planes and the bands are in `src/i18n/messages.ts`. Narrow screens keep the original diagrams, which read better there. `src/lib/diagrams.test.ts` checks the three layouts against the synced page in every language.

## Decision records

The decision records (`docs/adr/`) are synced and translated like every other page, but they are kept off the site and the MCP server: `HIDDEN` in `src/content/navigation.ts` drops them from the navigation, the search and the routes, and the two globs in `src/content/loader.ts` keep them out of the bundle. A link to one of them from another page opens it on GitHub. Remove the rule and the globs to bring them back.

## Languages

The interface, the landing page and every documentation page come in English, Portuguese and Spanish. English has no prefix, the others live under `/pt` and `/es`. The switcher in the header switches language on the same page and keeps the scroll position, and on a narrow documentation page the drawer of the sidebar carries it instead. The choice is remembered, and the first visit follows the browser language.

- **Interface.** Every label, the sidebar sections and the page titles are in `src/i18n/messages.ts`.
- **Pages.** `translations/<lang>/<source path>` replaces a synced page, for example `translations/pt/docs/vision.md` replaces `content/docs/vision.md`. All 68 pages are translated into Brazilian Portuguese and Latin American Spanish. A page that has no translation yet, such as a new one after a sync, shows the English text with a notice.
- **Anchors.** Give every translated heading the id of the English one, `## Visão {#vision}`, so links and the table of contents keep working across languages. `npm test` fails when a translation changes the anchors, the code blocks or the file name of a page.
- **Checks.** `npm run translations -- check <lang> --all` compares every translation with its English page: headings and ids, code blocks, the structure of diagrams, tables, link targets, inline code, length and prose left in English. `status` lists the pages that are missing, out of date or without an English page, and `stamp` records the English text a translation was made from. `translations/glossary.txt` fixes the terms.
- **Search.** Each language has its own index, built from the translated page when there is one.
- **A new language.** Add it to `src/i18n/locales.ts` and `src/i18n/messages.ts`, then add files under `translations/<code>/`.

`npm run sync` rewrites `content/` only, so translations are never touched. They can lag behind the synced English text, so run `npm run translations -- status` after a sync to see which pages are out of date. The MCP server answers in English.

## MCP server for AI agents

Sysora is a pre-release: static binaries on GitHub, an image on `ghcr.io` and the npm dist-tag `next`, but nothing on crates.io. An agent that guesses `cargo add sysora-agent` fails, and one that runs `npm install sysora` without a tag depends on what `latest` points to. This server gives agents the documented path instead.

| Tool | Purpose |
|---|---|
| `get_install_guide` | Install steps from the docs. `method` is `overview`, `npm`, `release-binary`, `binary`, `rust-library`, `docker`, `kubernetes` or `systemd`. Every guide names the documented commit and quotes the project status |
| `search_docs` | Full text search by section, with the `read_doc` call to follow up |
| `read_doc` | One page or one section of it, by source, route, title or short name, such as `docs/cli.md`, `/docs/cli` or `cli` |
| `list_docs` | Every page, grouped like the sidebar |

Every page is also a resource, `sysora://docs/<source>`, and the `install-sysora` prompt starts an agent on the right path. The server runs TypeScript directly with Node, so run `npm ci` in this checkout first.

### Run it

The server speaks the Model Context Protocol over two transports, with the same tools and the same content:

| Transport | Command | Use it when |
|---|---|---|
| stdio | `npm run mcp` | The client starts the process, which is how Claude Code, Cursor, VS Code and Claude Desktop run a local server |
| Streamable HTTP | `npm run mcp:http`, or `npm run dev` | The client connects to a URL |

`npm run mcp:http` listens on `http://127.0.0.1:8787/mcp`. `npm run dev` mounts the same endpoint on the dev server, at `http://localhost:5173/mcp`, and reloads the content when a file in `content/` changes. The HTTP transport is stateless: each request is answered on its own, there are no sessions, and `GET` and `DELETE` on `/mcp` answer 405. A browser that opens the address gets a page that says how to connect, and `GET /health` answers with the page count and the documented commit.

| Option | Variable | Default |
|---|---|---|
| `--http` | `MCP_TRANSPORT=http` | stdio |
| `--host <address>` | `MCP_HOST` | `127.0.0.1` |
| `--port <number>` | `MCP_PORT`, `PORT` | `8787`, and `0` picks a free port |
| `--allowed-host <name>` | `MCP_ALLOWED_HOSTS` | `localhost`, `*.localhost` and IP addresses |
| `--allowed-origin <url>` | `MCP_ALLOWED_ORIGINS` | none, so an `Origin` passes only when its host passes the host check |

The last two options repeat, and their variables take a comma or space separated list. A name that starts with a dot, such as `.example.com`, covers the domain and its subdomains, like the `allowedHosts` setting of Vite. Pass `*` to turn a check off. Without `--http` or `MCP_TRANSPORT=http`, the server refuses the other options.

The server does not authenticate, because it serves public documentation and its tools only read. It guards against DNS rebinding instead: a request whose `Host` is not allowed, or whose `Origin` is not allowed, gets a 403, and a request without an `Origin` header passes the origin check. A request body is capped at 1 MiB. To serve it beyond the machine, bind it with `--host 0.0.0.0`, name the host with `--allowed-host docs.example.com` and put TLS in front of it.

### Connect a client

The connect panel on the landing page shows the snippet of each client, for the URL of the server or for a local checkout, and copies it. The page that a browser gets from `/mcp` shows the same snippets, and both read them from `src/lib/mcpClients.ts`.

Claude Code, for every project of the current user, over HTTP:

```console
$ claude mcp add --scope user --transport http sysora-docs http://localhost:5173/mcp
```

Or from a checkout, over stdio:

```console
$ claude mcp add --scope user sysora-docs -- node /absolute/path/to/sysora-doc/mcp/server.ts
```

The other clients read a file: `.cursor/mcp.json` for Cursor, `.vscode/mcp.json` for VS Code and `claude_desktop_config.json` for Claude Desktop. Cursor and Claude Desktop use this shape, VS Code names the key `servers` and adds a `type`, and Claude Desktop reaches a URL through `npx -y mcp-remote <url>`:

```json
{
  "mcpServers": {
    "sysora-docs": {
      "command": "node",
      "args": ["/absolute/path/to/sysora-doc/mcp/server.ts"]
    }
  }
}
```

The tests exercise the protocol with the official SDK client over both transports. No client application runs in CI, so the snippets follow the documentation of each client and are not executed.

`SYSORA_DOCS_CONTENT` points the server at another content directory.

### Installing the command

`get_install_guide` with `npm` answers with `npm install -g sysora@next` and two cautions. The launcher is for interactive use, because the hardened unit runs the native binary and Node does not start under `MemoryDenyWriteExecute=yes`. And the dist-tag can be older than the documented snapshot, because the launcher and the native packages are published one at a time, so the guide tells the agent to compare `npm view sysora@next version` with the documented version before it relies on a newer command. `release-binary` builds the download, checksum and unpack commands of the GitHub release from the manifest, and installs the documented version itself.

### Using Sysora from a Rust project

`get_install_guide` with `rust-library` answers with git dependencies pinned to the documented commit, because the crates set `publish = false`:

```toml
[dependencies]
sysora-agent = { git = "https://github.com/cspatric/sysora", rev = "c7cb8f4" }
sysora-observers = { git = "https://github.com/cspatric/sysora", rev = "c7cb8f4" }
sysora-telemetry = { git = "https://github.com/cspatric/sysora", rev = "c7cb8f4" }
```

On 2026-12-18 these lines were built into a scratch crate against the pushed commit `c7cb8f4` (`0.1.0-alpha.3`), and the `custom_observer` example of the agent crate ran: its first round collected 74 samples, and a later round raised one finding and opened one incident on the host that ran it.

### Models

`get_install_guide` with `overview` says that models are optional and that the agent runs on its statistical detectors without a pack. From `0.1.0-alpha.3` the npm packages, the release tarballs and the container image carry the pack `sysora-trained`: three small models that its readme calls Lab evidence only. A build from source has none, and the guide gives the `sysora models install` command for it.

## Search engines and link previews

Every page carries its own head: a title, a description, a canonical address, `hreflang` links to its three languages with the English page as `x-default`, Open Graph tags and a Twitter card. The preview image is `public/brand/social-preview.png`, 1280 by 640 pixels and under 300 KB, which a test checks.

- **Title.** The label of the page followed by ` - Sysora`. The landing page uses its headline.
- **Description.** The landing page uses the lead of the hero. A documentation page uses the text in `src/i18n/descriptions.ts` when its route has an entry there, and otherwise the first paragraphs of the page, cut at a sentence or a word to 160 characters (`src/lib/description.ts`). A test fails when a description is repeated, too long or has markup in it.
- **Address.** `VITE_SITE_URL` is the public origin of every absolute address, `https://sysora.lat/` unless you set it, for example `VITE_SITE_URL=https://docs.example.com/ npm run build`. It is separate from `SYSORA_DOCS_BASE`, which only prefixes the asset paths. A value that is not an http or https URL fails the build.
- **Not found.** `404.html` and the not-found route carry `noindex,follow` and no address.

Two things write these tags. In the browser, `usePageSeo` replaces them on every navigation, and each managed tag has a `data-seo` attribute so that none is added twice. At build time, `seo/run.ts` runs after `vite build` and writes one HTML file per route, such as `docs/cli/index.html`, `pt/docs/cli/index.html` and `es/index.html`, plus `404.html`, `robots.txt` and a `sitemap.xml` that lists the alternates of each page. `index.html` stays a generic shell with the description and the image but no address, because a host may serve it for any path.

A host has to map `/docs/cli` to `docs/cli/index.html` for the preview of a page to be its own. GitHub Pages does, with a redirect to the address with a trailing slash. For nginx use `try_files $uri $uri/index.html /index.html;`, and for Caddy `try_files {path} {path}/index.html /index.html`. `npm run preview` maps only the addresses with a trailing slash, such as `/docs/cli/`. A host that serves `index.html` for every path still works: previews then show the generic shell, and crawlers that run JavaScript get the right tags from the browser code.

GitHub does not read the preview image from the repository. Upload `public/brand/social-preview.png` in the repository settings, under Social preview, to set the image of the repository link itself.

## Hosting

`npm run build` writes a static site to `dist/`, with one page per route as described above. A host that serves `index.html` for unknown paths works too, and GitHub Pages serves `404.html` for a path that does not exist. To host below a path, set `SYSORA_DOCS_BASE` to it with both slashes, for example `SYSORA_DOCS_BASE=/sysora-doc/ npm run build` for the project page at `https://cspatric.github.io/sysora-doc/`.

`.github/workflows/pages.yml` publishes `dist/` to GitHub Pages. It runs only when you start it from the Actions tab, so nothing is deployed until you do, and it needs the Pages source set to GitHub Actions in the repository settings first, which only the owner can do. It builds with the base path of the Pages site and passes the repository variable `SITE_URL` as `VITE_SITE_URL`, so set that variable when the site is served from an address other than `https://sysora.lat/`. To deploy on every push to `main`, add `push` with `branches: [main]` under `on`.

The MCP endpoint is not part of the static build, and a static host cannot run it. In `npm run dev` the connect panel offers the URL of the dev server. In a build it offers only the local process snippets, unless `VITE_MCP_URL` names a server that you run, for example `VITE_MCP_URL=https://docs.example.com/mcp npm run build`, and then it offers that URL first. Run `npm run mcp:http` on a host with Node 22.18 or newer, behind TLS, and name its address with `--allowed-host`.

## Layout

```text
.github/        CI, Dependabot, issue and pull request templates, CODEOWNERS
content/        synced markdown and manifest.json
translations/   hand translated pages, one folder per language
mcp/            the MCP server: document store, install guides, tools, HTTP transport and access policy
seo/            the build step that writes one page per route, 404.html, robots.txt and sitemap.xml, and the Vite plugin that tags index.html
public/         favicon, brand files and static assets
scripts/        sync-docs.mjs, translations.mjs, build-brand.mjs and render-brand.sh
src/brand       the mark geometry, the wordmark outline and the asset generator
src/components  header, GitHub button, landing and its sections, agent traces, footer, setup prompt, connect panel, sidebar, table of contents, search, markdown, diagrams, video
src/config      the presentation video, the MCP endpoint, the logos of the agents and of the dashboards, the numbers and the model facts of the landing page, the site address and the social image
src/hooks       theme, scroll position, copy, active heading, GitHub stars and the tags of a page
src/viz         the hero figure: the floor, the axes, the band, the pods and their labels, and the walking spider
src/i18n        locales, messages, the descriptions written for some pages and the stored language preference
src/content     routes and navigation, manifest access and lazy markdown loading
src/lib         link resolution, markdown scanning and search, the client snippets shared with the MCP server, the setup prompt, the star counter, the diagram layouts, the spider on the page, the tags and the description of a page and the fleet, the world and the camera of the hero figure
src/styles      design tokens, the glass surfaces, the header, the landing, the setup prompt and the other stylesheets
```

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) first. It covers the toolchain, the rules that the tooling and the review enforce, how to update the content and the translations, and the commit message format. Everyone who takes part follows the [code of conduct](CODE_OF_CONDUCT.md), and a vulnerability goes through the [security policy](SECURITY.md).

## License

Apache-2.0, like Sysora, see [LICENSE](LICENSE). The synced documents belong to the Sysora project.
