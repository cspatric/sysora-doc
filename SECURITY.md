# Security policy

## Supported versions

This repository has no versioned releases. Only the latest commit on the `main` branch is supported, and fixes are not backported.

| Version | Supported |
| --- | --- |
| Latest `main` | Yes |
| Anything else | No |

## What this repository does today

These facts define the attack surface that a report is judged against.

- The site is a static single page application. It is built from `src/` and the synced markdown in `content/`, and it runs in the visitor's browser.
- It sends no request outside its own files, with two exceptions. Every page asks `api.github.com` for the star count of the repository named in `content/manifest.json`, with a plain `GET` that carries no cookie and no identifier, so GitHub sees the address of the visitor and the origin of the site, as it would for any request. And when a visitor clicks play on the presentation video, it loads the YouTube player from `youtube-nocookie.com` or the Vimeo player with `dnt=1`. It sets no cookie of its own and has no analytics. It stores the theme, the language and the last star count in `localStorage`. Every font is bundled with the site.
- Markdown is rendered without raw HTML. Mermaid diagrams are drawn with `securityLevel: 'strict'`.
- The MCP server reads the files in `content/`, makes no outgoing network call and writes nothing. It answers only for documents that appear in the manifest, and it refuses any other path. Over stdio, which is the default, it opens no port. With `--http`, and inside `npm run dev`, it listens on one port at `/mcp`: on `127.0.0.1` unless you bind another address, with no session and no authentication, because every tool only reads public documentation. It refuses a request whose `Host` or `Origin` is not allowed, which is the guard against DNS rebinding, and it caps a request body at 1 MiB.
- `npm run sync` runs `git show` with fixed arguments against a checkout that you name. It does not run a shell.

## Reporting a vulnerability

Do not open a public issue, pull request or discussion for a suspected vulnerability.

Report it privately with GitHub private vulnerability reporting:

1. Open the Security tab of the repository at https://github.com/cspatric/sysora-doc/security.
2. Choose **Report a vulnerability**.
3. Describe the problem and submit the form.

Helpful details:

- the address of the page, or the MCP tool and its arguments
- the steps or the proof of concept that reproduce the problem
- the impact as you understand it, and a suggested fix if you have one

If the form is not available to you, open a public issue that says only that you need a private channel for a security report, without any technical detail, and a maintainer will answer there.

## Scope

In scope:

- the site code in `src`, for example script injection through the markdown, a link or a video id, or anything that makes the site send a request that this policy says it does not send
- the MCP server in `mcp`, for example reading a file outside the document set, any way to make it write or make an outgoing connection, or a request that gets past the host and origin checks of the HTTP transport
- the scripts in `scripts`
- the workflows in `.github`, for example script injection, token permissions that are too broad, or anything that could tamper with the build

Out of scope:

- the Sysora agent and its documentation text, which belong to [github.com/cspatric/sysora](https://github.com/cspatric/sysora); report a vulnerability there with its own [security policy](https://github.com/cspatric/sysora/security/policy)
- vulnerabilities in third-party dependencies that this repository cannot reach: report them upstream, and tell us if the lock file pins an affected version
- problems that require an attacker who can already change the files of the checkout or the content directory that `SYSORA_DOCS_CONTENT` names
- reports from automated scanners without a demonstrated impact, social engineering and physical attacks

## Response targets

These are targets, not promises. This is a small project and response times can slip.

| Step | Target |
| --- | --- |
| Acknowledge the report | 5 business days |
| Confirm or decline the report and rate its severity | 10 business days |
| Fix or mitigate a confirmed issue | 90 days, sooner for severe issues |

We will keep you informed while we work on it, credit you in the advisory unless you prefer not to be named, and publish the advisory once a fix is available. We ask you to keep the details private until then, and for at most 90 days after the report.

## Safe harbor

We consider research done in good faith and within this policy to be authorized, and we will not pursue or support legal action against it. Good faith means:

- you test only against systems you own or have permission to test
- you access only the data needed to show the problem, and you do not modify, delete or share data that is not yours
- you do not degrade the service of others, and you do not use social engineering
- you report promptly and keep the details private until the advisory is published

This is a statement of intent by the maintainers, not a contract. It covers this project only: it does not authorize testing of GitHub, hosting providers, video platforms or any other third party, and it does not bind them.
