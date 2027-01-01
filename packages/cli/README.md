# @ucm-kit/cli

Check UCM contracts in any repository, and report the result to the person who
exported them.

A **UCM contract** is a JSON file describing a UI component exactly as it exists
in Figma: its variants, its structure, its design tokens, its usage rules. It is
written by the [UCM Contract
Exporter](https://github.com/Vassili-g/UCM-Toolkit) Figma plugin and committed
next to the component's code. This command reads those files and reports
whether they are valid, whether their references resolve, and whether the code
matches them.

## Quick start

Requires Node 22 or later. At the root of the repository:

```sh
npx --yes @ucm-kit/cli@0.4.241 init
```

1. Commit and push the files `init` wrote.
2. Make the check block merges: see [GitHub](#github) or [GitLab](#gitlab).
3. Give the repository URL to the designer, who enters it in the Figma plugin
   with an access token.

To run the check locally:

```sh
npx --yes @ucm-kit/cli@0.4.241 check --report ci-report.md
```

`--yes` skips the npx confirmation prompt. Pin an exact version, without `^`:
a range lets npx install a build this project has not tested.

**The repository does not have to be a Node project.** The workflow `ucm init`
writes needs no `package.json`, so an iOS or Android repository, or a plain
folder of contracts, can have its exports checked. When a `package-lock.json`
exists, the workflow runs `npm ci` first, so `ucm check` finds a stack adapter
the repository installed. It runs the CLI installed in `node_modules`, so
updating the dependency does not require a second version edit in the workflow.
Without a Node manifest, the portable check uses the CLI served by npm.

## Commands

| Command | What it does |
|---|---|
| [`ucm init`](#ucm-init) | Installs what the repository is missing, never overwriting a file that already exists |
| [`ucm check`](#ucm-check) | Checks every contract and renders the report |
| [`ucm deroger <component> <kind> <coordinates…> --motif "…"`](#waiving-a-code-finding) | Writes the motivated waiver of a code finding |
| `ucm icons` | Lists the icons the contracts ask this repository to draw |
| [`ucm tokens css --out <file>`](#the-token-stylesheet) | Writes the CSS stylesheet of the tokens and their modes |
| [`ucm tokens references [--verifier] <files>`](#token-references-in-code) | Replaces token references in code files and stylesheets |
| [`ucm tokens sorties`](#the-token-output-files) | Writes the TypeScript or JSON files of the tokens, as `sorties` in `ucm.config.json` asks |
| [`ucm aides [<aide>]`](#implementation-guides) | Lists the implementation guides, or prints one |
| [`ucm guide <contract>`](#the-guide-of-a-contract) | Prints what an agent reads before implementing that contract |
| [`ucm rapport-github`](#github) | Posts the report as a comment on a GitHub pull request |
| [`ucm rapport-gitlab`](#gitlab) | Posts the report as a note on a GitLab merge request |
| `ucm --help` | Prints every command and option |

Every command exits with the same codes:

| Code | Meaning |
|---|---|
| `0` | The command did what it was asked |
| `1` | Checks failed |
| `2` | The invocation or the configuration is at fault |

A faulty invocation never exits with `1`, so it cannot pass for failed checks.

## `ucm init`

```sh
ucm init [--components <dossier>] [--tokens <dossier>] [--implementation <motif>] [--sans-agents] [--forge github|gitlab]
```

| Option | Default | Effect |
|---|---|---|
| `--components <dir>` | `components` | The folder the contracts are stored under |
| `--tokens <dir>` | the repository root | The folder that holds `tokens.json` |
| `--implementation <pattern>` | `{dir}/{id}.tsx` | The file that implements a contract: `{dir}` is the contract's folder, `{id}` its identifier |
| `--forge github\|gitlab` | detected, see below | The forge whose CI is written |
| `--sans-agents` | off | Writes neither the agent relays, nor `.ucm/conventions.md`, nor the templates |

`--tokens` takes a folder, and `ucm.config.json` stores the file path
`<dir>/tokens.json`. `--implementation` must contain `{id}`; without it, every
contract would resolve to the same file. A repository that does not write React
states its own extension:

```sh
npx --yes @ucm-kit/cli@0.4.241 init --components Sources/DesignSystem --implementation '{dir}/{id}.swift'
```

The three path options act only on a first install. `ucm init` never overwrites
an existing `ucm.config.json`, and says so when options were passed. To change
a path later, edit that file.

Without `--forge`, the host of the `origin` remote decides, then the presence of
`.gitlab-ci.yml`, and GitHub otherwise. The command names the forge and the
signal it followed.

### What it writes

Five control files, then what an agent needs, unless `--sans-agents` is passed.
The command explains each file as it writes it. An existing file is kept as it
is, and the command names what it left alone.

| File | Why |
|---|---|
| `ucm.config.json` | Where the contracts, the tokens and the implementations live |
| `.gitattributes` | Keeps contracts and tokens in LF, so a re-export from a Windows machine does not produce a whole-file diff |
| `.vscode/settings.json` | Binds `*.contract.json` to the JSON Schema of the installed package, so the editor validates as you read |
| `.gitignore` | Keeps `ci-report.md` out of the repository; it is regenerated on every run |
| `.github/workflows/ucm.yml` | Runs the check on every pull request and posts the report as a comment. On GitLab, `.gitlab/ucm.gitlab-ci.yml` and `.gitlab-ci.yml` replace it |
| `.agents/skills/ucm-implementer/SKILL.md`, `.claude/skills/ucm-implementer/SKILL.md` | Two identical relays: an agent loads one before writing a component, and runs `ucm guide` with the repository's installed CLI, or at the pinned version when it is missing |
| `.ucm/conventions.md` | The repository's stack and writings, with its instructions in a comment |
| `.ucm/gabarits/` | The templates of the installed stack adapter, when it publishes some |

The workflow is yours once written, and `ucm init` never rewrites it.

The command then prints the lines it does not write, each with its file:
`@ucm-kit/cli` in `devDependencies`, `ucm tokens css` at the head of the `dev`
and `build` scripts, the import of the generated stylesheet, and the optional
`modes` section when `tokens.json` declares axes. A line already present is not
printed. An installed adapter that fails to load is reported, and the rest is
installed.

### `ucm.config.json`

**This file is the only authority on where an export lands.** The Figma plugin
reads it before publishing, and `ucm check` reads it before looking for
contracts. Without the file, the defaults below apply on both sides. A file that
exists but is malformed is refused on both sides.

```json
{
  "components": "components",
  "tokens": "tokens.json",
  "implementation": "{dir}/{id}.tsx"
}
```

Each path is relative to the repository root and written with `/`. A path that
starts with `/` or a drive letter, contains `\`, or has an empty, `.` or `..`
segment is refused: the plugin would write outside the repository with the
designer's token, and the check would read outside it.

`implementation` must contain `{id}`: `ucm check` refuses a configuration without it.

The optional `sorties` key lists the files derived from the token file
([The token output files](#the-token-output-files)). When it is present, the
Exporter plugin uses it instead of the setting the designer made in the plugin
for this repository, and shows it greyed out. `ucm tokens sorties` reads only
this key: a setting made in the plugin alone does not reach the CLI.

The file holds no version number. The installed package decides which contract
versions it reads.

### GitHub

The workflow runs on every pull request and on every push to `main`. If the
default branch has another name, change it in `.github/workflows/ucm.yml`.

Its `contrats` job runs the check with read-only permissions. Its `commentaire`
job runs no code from the repository: it receives the report as an artifact
and posts it with `ucm rapport-github`, replacing its previous comment:

```sh
npx --yes @ucm-kit/cli@0.4.241 rapport-github --depot "$GITHUB_REPOSITORY" --demande "$NUMERO" --fichier ci-report.md
```

| Option | Effect |
|---|---|
| `--depot <owner/name>` | The GitHub repository |
| `--demande <number>` | The pull request number within that repository |
| `--fichier <path>` | The report written by `ucm check --report` |
| `--api <url>` | The GitHub API; `https://api.github.com` by default |

The command reads the token from `GITHUB_TOKEN` and never prints it. It reads
the account of the token with `GET /user`; an integration token gets a 403
there, and the account is then `github-actions[bot]`, the author of the
comments it writes. It reads every page of comments, and replaces the most
recent one that this account wrote and that starts with the
`<!-- ucm-rapport -->` marker. It creates a comment otherwise. A report
carrying `<!-- ucm-sans-objet -->` in its first two lines replaces an existing
comment and never opens one, so a pull request that touches nothing UCM stays
free of comments. Without the variable it says so and exits with `0`: the
report stays in the job artifacts. A refused token exits with `1` and names
the fix.

A red check blocks a merge only when the base branch requires the `contrats`
status check, in a branch protection rule or a ruleset. GitHub offers these on
public repositories and on paid plans. Without that setting, the report
announces a blocked merge that is not blocked.

### GitLab

`init --forge gitlab` writes `.gitlab/ucm.gitlab-ci.yml`, two jobs with no
global key, so the project's other jobs keep their rules. `ucm` runs the check
in merge request pipelines and on the default branch; `ucm-rapport` posts the
note in merge request pipelines. Both take the default `test` stage. A new
`.gitlab-ci.yml` includes the file; an existing one is left alone, and the
command prints the `include` line to add. It also prints the settings it
cannot make:

- create the CI/CD variable `UCM_GITLAB_TOKEN`, masked and not protected,
  holding an `api` token of an account with the Reporter role on this project
  only: a service account's personal token, or a project access token where
  the GitLab plan offers one. Export branches are not protected, so a
  protected variable would be empty there. Every pipeline of every branch reads
  an unprotected variable, and any user who can push a branch can print it: the
  Reporter role limits that token to reading and commenting;
- tick "Pipelines must succeed" in the merge request settings. Without it, a red
  report does not block the merge it says is blocked;
- keep `test` in `stages:` when `.gitlab-ci.yml` declares them: GitLab refuses a
  pipeline whose job names a missing stage;
- put `- if: $CI_PIPELINE_SOURCE == "merge_request_event"` first in
  `workflow:rules` when `.gitlab-ci.yml` declares rules without it: GitLab then
  creates no merge request pipeline, and `ucm` checks no export.

Both jobs set `inherit: default: false`. A project `default:` block does not
reach them: its `before_script` would run before the token is unset, and would
fail in `ucm-rapport`, which has no clone. Global variables are still inherited.
`ucm` unsets `UCM_GITLAB_TOKEN` before `npm ci`, so install scripts do not
inherit it on executors that set variables in the job script. `ucm-rapport`
runs no code from the repository: it clones nothing, receives `ci-report.md`
as an artifact, disables install scripts, and runs `npx` from an empty
directory. It writes a minimal report when the check stopped before writing
one, then posts the report:

```sh
npx --yes @ucm-kit/cli@0.4.241 rapport-gitlab --projet "$CI_PROJECT_ID" --merge-request "$CI_MERGE_REQUEST_IID" --fichier "$CI_PROJECT_DIR/ci-report.md" --api "$CI_API_V4_URL"
```

| Option | Effect |
|---|---|
| `--projet <id>` | The GitLab project, by identifier or path |
| `--merge-request <iid>` | The merge request number within that project |
| `--fichier <path>` | The report written by `ucm check --report` |
| `--api <url>` | The GitLab API; `https://gitlab.com/api/v4` by default |

The command reads the token from `UCM_GITLAB_TOKEN` and never prints it. It
replaces the note that the token's account wrote with the `<!-- ucm-rapport -->`
marker, and creates one otherwise. A report carrying `<!-- ucm-sans-objet -->`
is the exception: it replaces an existing note, and never opens one, so a merge
request that touches nothing UCM stays free of comments. Written by `ucm check`
when the merge request changes no contract, no `tokens.json`, no
`ucm.config.json` and no resolved implementation. Without the variable it says so and exits
with `0`: the report stays in the job artifacts. A refused token exits with `1`
and names the fix. The job allows failure, so a refused token leaves the
pipeline the colour of the check.

## `ucm check`

| Option | Effect |
|---|---|
| `--base <sha>` | Scopes the report to what the merge request changes, since that commit |
| `--report <path>` | Writes the markdown report to that path, in addition to the terminal |

The report stops before 65,536 characters, the size of a GitHub comment, and
says so in its last line. It opens with the `<!-- ucm-rapport -->` marker, which
counts towards that limit and lets a publisher find the comment to replace. The
verdict follows and is never cut; the terminal output keeps every detail.

With `--base`, a merge request that changes no contract, no `tokens.json`, no
`ucm.config.json` and no resolved implementation gets a one-line report marked
`<!-- ucm-sans-objet -->`. A publisher replaces an existing comment with it and
never creates one. Blocking verdicts ignore this rule and always print in full.
Without `--base`, the report covers the whole repository.

### What the report says

The report is written for the **designer** who validates the export. Every
reason a merge is refused appears in it, so the designer never opens a CI log.

Seven checks run on each contract. **A check blocks when the file on disk cannot
be read as it stands**, and warns when the read succeeds and the gap points at
the code or at the token file.

| Check | Verdict |
|---|---|
| The contract is readable and complete | Blocks |
| This repository can read that contract version | Blocks |
| Composition: every nested component has its own contract, the lists agree, no cycles | Blocks |
| Typography tokens have the expected type | Blocks |
| Every `{token.path}` cited exists in the token file | Warns, but a missing or unreadable token file blocks |
| The code exposes the props the contract declares, with a stack adapter installed | Blocks a pull request that touches the code or a contract with a gap; otherwise reports the lag |
| Each text, icon, border or ring colour reaches its contrast against its background | Information, never blocks |

Blocking a gap in the code is class 6 of `docs/format/COMPATIBILITE.md`: the
format does not change, but a pipeline that stayed green on a gap turns red. A component whose contract was exported after
its code is reported as behind its contract and does not block the designer's
export. A developer who accepts a precise gap writes it in
`.ucm/derogations.json`. Each entry names `composant`, `ecart` (its `genre` and
coordinates), `export` (the `meta.exportedAt` of the contract), `motif` and
`par`; an unknown field refuses the entry. An entry stops applying when the
next export changes `meta.exportedAt`. An agent never writes this file.

The direction of a version gap names who fixes it. A contract that is too old
is re-exported by the designer. A contract that is too new needs this package
upgraded by a developer.

Before any contract, the check reads the format version at the root of the
token file. A version newer than this package reads blocks the merge, and a
developer upgrades the UCM packages. A mark that is not a version blocks too,
and the designer runs the token export again. Both apply even in a repository
with no contract yet.

The contrast diagnostic applies to any `tokens.json`, whatever its
collections are named. Each colour of a variant is read through the first
alias of its token and measured against its background, found by the rule of
FORMAT.md section 2, in each brand and theme. It reports a `foreground` or
`icon` colour under 4.5:1, and a `border` or `ring` under 3:1, as
information that never blocks the merge. The contract does not say whether a
text is large, where the threshold drops to 3:1: a false signal stays
information. A colour outside sRGB, or translucent, is not measured.

The check also judges the architecture of `tokens.json`, with the two checks
UCM Architect runs on a Figma file: the theme's variables, the layers they
target, scopes, modes and the sizing scales. It applies without any option,
because every tool except the Exporter follows the UCM architecture. Its
findings are information and never block the merge, so a pull request that
carries only tokens stays green. The report groups them by kind, with the count
and three examples of each, in its last section, and only when the pull request
changes `tokens.json` (without `--base`, always). A file where no collection has
a UCM name gets one line saying the architecture is not judged. Composite tokens
(typography, shadow, curve) are not Figma variables and are not judged.

A token removed from the design system warns too, so an older contract does not
hold back the tokens. A contract may land before the code that implements it.

A repository with no contract passes. Right after `ucm init`, `ucm check`
returns `0` and reports the next step. From the first contract on, a missing
token file blocks the merge.

The report also relays the warnings the export wrote into the contract, and the
verdict of the repository's own tests when an orchestrator passes it in through
the `UCM_ECHECS_DE_TESTS` environment variable, a JSON object with `echoue` and
`echecs`.

### Optional stack adapters

The first five checks read contracts and tokens only, whatever the repository
is written in. Comparing a contract to real code needs a stack adapter.

`ucm check` discovers an adapter installed **by the repository**, resolving from
the checked root rather than from the npx cache. Install
[`@ucm-kit/adapter-typescript`](https://www.npmjs.com/package/@ucm-kit/adapter-typescript)
for prop and composition parity in TypeScript projects. Without an adapter, the
report says the implementation was not read, and never that it is conformant.

An enum prop with two or more values and no contract `default` must be required
in the TypeScript interface. The adapter generates required members for these
props in the host interface of a contract with internal pieces. A piece without
its own props interface is checked through the props exposed on its host.

## Token references in code

In code files, `ucm tokens references <files>` rewrites every string literal whose whole
content is a contract reference, `"{path}"`, into `"var(--name)"`. The name
comes from the token file, the same rule as the stylesheet, and the quotes, line
endings and byte order mark of the file stay as they are. A second run changes
nothing. The fallback of a variable is also rewritten:
`"var(--ucm-icon-color, {path})"` becomes `"var(--ucm-icon-color, var(--name))"`.

In `.css`, `.scss` and `.less` files, write references in declaration values,
for example `color: {theme.text};` or `border: 1px solid {theme.border};`.
In `.scss` and `.less` files, variables count as declarations, at the top level, in a block or as a named argument: `$gap: {spacing.md};`.
A reference outside a value, such as a positional mixin argument, stays in place, is named and exits with 1.
The command replaces each reference with `var(--name)` without quotes.
An entire quoted reference such as `"{theme.text}"` also loses its quotes.
Block comments stay unchanged.
Line comments also stay unchanged in `.scss` and `.less` files. The `//` of an unquoted `url()` does not start a comment.

```sh
npx --no-install ucm tokens references src/components/Button/Button.tsx
npx --no-install ucm tokens references --verifier src/components/Button/Button.tsx
```

In code files, the command leaves a reference in place, names it with its file and line, and
exits with 1 when the reference is absent from the token file, sits in a longer
string or a template, or is an argument of a call, whatever its rank.
A JSX attribute and the body of an arrow function are not arguments.
A reference to a whole text style also stays: the stylesheet declares one
property per field, such as `--name-font-size`, and none at the style name.
A token file in a newer format version stops the command with exit 2.
An absent reference also stays in place in a stylesheet and exits with 1.
Two paths that give the same
CSS name stop the command before any write, with exit 2. So does a file the
command reads: the token file, `ucm.config.json` or a `.contract.json`. A repository whose
`.ucm/conventions.md` has a `## resolution-token` section, byte order mark or not, keeps its own writing:
the command refuses to write there, and `--verifier` exits 0. The section covers
only the files whose nearest conventions file it is in: `--verifier` still checks
the other files of the call.
`--verifier` writes nothing and exits with 1 when a reference remains.

## The token output files

`ucm tokens sorties` reads the `sorties` key of `ucm.config.json` and the token
file it names. Each entry is `{ "format": "typescript" | "json", "decoupage": "type" | "fichier-unique", "resolution": "valeurs", "dossier": "<folder>" }`,
and two entries never share a `dossier`. The command writes the same files the
Exporter plugin offers for the same `tokens.json`, with the final value of each
token per mode.

```sh
npx --no-install ucm tokens sorties
```

It computes every file before writing the first. Exit 0: files written, and a
file whose content did not change is not rewritten. Exit 1: a token is refused
(the output names its path and the reason) or the token file is missing,
unreadable or in a newer format version; the previous files stay. Exit 2: no `sorties` key, an invalid entry,
or an unknown option. The command never deletes a file.

## The token stylesheet

`ucm tokens css` reads token format versions 1 to 4. It writes each `number` value as stored. An opacity exported in version 3 is a fraction (`0.7`); a version 2 value of `70` keeps that CSS value.

`ucm tokens css --out <file>` reads the token file that `ucm.config.json`
names and writes custom properties for its tokens. Each property is named by
`tokenCssVariable`, the rule `@ucm-kit/core` publishes. An alias stays a
`var()`, so a token keeps following the token it cites. A composed colour (an
alias with an opacity) that keeps its reference in `com.ucm.aliasOpacity` is
written `color-mix(in srgb, var(--target) 10%, transparent)`, so it follows the
mode of its target. The opacity is a percentage, or `calc(var(--opacity) * 100%)`
when it is a variable (`* 1%` before version 3). A raw colour whose opacity is a
variable keeps its own colour in the mix, with the alpha it had before the
opacity, so the opacity follows the axis of its variable. An entry of
`com.ucm.aliasOpacity` applies only to the mode it names: without an entry for
the mode read (`--sans-modes` reads the default mode), the property keeps the
literal `$value`. A reference the file does not declare keeps the final colour,
and so does an extension override, a raw colour whose opacity is 0 (its own
colour is lost, and a note names the token) and a mode without an entry.

Version 4 styles produce one property per typography field, such as
`--styles-typography-prose-font-size`. Typography settings with a CSS property
also produce properties for text transform, decoration, indentation, font style
and trimming. A font style name with a width word (« Condensed Bold ») also
produces `font-stretch` (`condensed`); a style variable whose italic or width
changes with the mode writes a note instead of the property. Paragraph spacing has no CSS property and stays in the source
extension. Shadows produce one ordered `box-shadow` value, including `inset`.
Linear gradients produce one `linear-gradient()` value with stop positions.
Every gradient names its interpolation space (`in srgb`, or `in display-p3`
for a Display P3 file), so stops mix as in Figma rather than in Oklab.
Radial gradients produce `radial-gradient(ellipse at center, ...)` with a note
that the original center and radius are not reproduced. Angular gradients
produce `conic-gradient()` with a center and starting angle derived from the
inverse Figma transform in normalized box coordinates. Their stop positions
are percentages of a turn. Diamond gradients produce no CSS property and add
a note naming the style. Other tokens still produce CSS. Unknown gradient
types are refused.
Each style is redeclared under the union of the axes its references reach.
`ucm check` rejects missing references and active alias cycles in version 4
tokens, including references inside styles.
With `--base`, such a fault blocks when the merge request changes the token
file or the code being judged. Otherwise the terminal warns and nothing blocks.

```sh
npx --no-install ucm tokens css --out src/generated/tokens.css
```

`--no-install` runs the version pinned in `devDependencies`. Run the command
before `dev` and `build`, in place of any other generator of the same
stylesheet, and import the generated file once, from the application's CSS
entry point.

| Option | Effect |
|---|---|
| `--out <file>` | The stylesheet to write. Required |
| `--sans-modes` | Writes the default value of every token, for a token file exported before axes were declared |

**Modes are attributes.** Each axis of `tokens.json`, one per Figma collection
with several modes, is selected by an HTML attribute on any element: its
subtree takes that mode, and removing the attribute gives back the mode
inherited from above. The attribute is `data-` followed by the axis name, as
the command prints it. A repository names another one in `ucm.config.json`:

```json
{
  "modes": { "color-brand-tokens": "data-brand" },
  "css": { "fontFamilyFallback": "sans-serif" }
}
```

Two axes with the same set of modes may share an attribute. A component reads
tokens and never declares an attribute, so any ancestor can switch its mode.

A collection that Figma extended collections override, an experimental reading,
adds the axis `<axis>-extensions`: its attribute takes `base` for the collection
itself, or the name of an extension.

A token without a value in a context, because the export found no target for its
alias, is declared `initial` there. A `var()` reading it takes its fallback, and
never the value of an enclosing context. The command names the token.

The command writes nothing and exits with `1` when the file cannot give a
correct stylesheet: an alias to a missing token, two token paths that give the
same property, two extension names that give the same CSS name, an alias cycle
that a context can reach, an alias whose type changes in a mode or an extension,
or modes the export did not attach to an axis. A key of `modes` that names no
axis of the token file exits with `2`. The previous stylesheet stays in place. A
token file exported before axes were declared is refused with that reason, and
`--sans-modes` applies until the tokens are exported again. Without a token
file, the command writes an empty stylesheet when no contract cites a token, and
refuses otherwise.

## Implementation guides

Each characteristic a contract can carry, a grid, a `ring`, a composed
dependency, has a guide in `aides/`. A guide has three parts: its meaning, which
UCM owns and a repository never changes; a default way of writing it, in CSS;
and the proof that checks it. Guides without a default writing are anchors: the
repository answers them.

`ucm aides` lists the guides and where each writing comes from. `ucm aides
<aide>` prints one. A repository replaces a default writing, or answers an
anchor, in `.ucm/conventions.md`:

```md
Stack: React 19, styles as typed `CSSProperties` `style` objects. One folder per component, tests alongside.

## contour-ring
<!-- ucm:copie contour-ring <version> <fingerprint> -->

Class `ring` of `src/styles/outlines.module.css`.

Contrôle : `npm run lint:css`
```

The text before the first section describes the stack, and is the writing of
the `composant` guide. A `## <aide>` section replaces that guide's default
writing. `ucm aides` reports an unknown title, a duplicate section, a
`## composant` section and a token reference in a section. The file closest to
a path applies, searching up to the folder that holds `ucm.config.json`, never
above the repository.

A `Contrôle :` line adds its commands, between backticks, to the proof of the
guide of the section that holds it. Before the first section, it applies to the
`composant` guide and does not answer the `controles` question, which expects a
`## controles` section. `ecritures-par-defaut: non` on the first line prints meanings only, for a
repository that writes neither TypeScript nor CSS: a guide that asks a question
then lists it under « Non tranché ».

`ucm aides <aide> --personnaliser [<path>]` appends that guide's section, with
its default writing to edit, to the conventions file closest to `<path>`.
`composant` has no section, and the command refuses it. The marker records the
version and a fingerprint of the copied writing: when the default writing
changes, `ucm aides` and `ucm guide` name the section to read again, and a
marker without a fingerprint is named as well. An existing section is never
overwritten.

## The guide of a contract

`ucm guide <contract> [--out <file>]` prints, in one Markdown document, or
writes to `<file>`:

1. what to read again first: conventions anomalies, copied sections whose
   default writing changed, `@ucm-kit/cli` pins that differ between the two
   relays, the workflow and `package.json`, and an `@ucm-kit/core` installed in
   the repository at another version than the one this CLI runs with;
2. the procedure, `procedure.md`;
3. the text before the first section of the closest conventions file;
4. the target contract's version, portable coverage and export diagnostics,
   then the props and samples of each dependency; the target contract stays in
   its own file and is not copied into the guide;
5. the component's texts, in two lists: placeholder texts, which the screen
   replaces through a prop and which the code never contains, and final texts,
   which the code writes as they are, with no prop;
6. for each piece the host places, the view `resoudreOccurrence` resolves for
   each combination of exposed piece axes (a size, for instance) and each state
   of the piece's `stateModel`: boxes,
   typography, icons and paints, with the host variants that share it;
7. each guide the contract's characteristics use, with the repository's section
   or the default writing, and the proof;
8. the anchors the conventions leave open, as questions for a developer;
9. the mode axes that reach the contract, their attributes, and the contexts to
   check;
9. the icons the contract asks for, then the size of each part.

The command exits with `1` when the composition graph or the token file is
inconsistent, and with `2` for an invocation, a configuration or a contract it
cannot read, a contract version outside its reading window included.

## Waiving a code finding

`ucm deroger <component> <kind> <coordinates…> --motif "<reason>" [--par "<name>"]`
writes one entry to `.ucm/derogations.json`. Fix the code first: only a finding
the code cannot fix gets a waiver. Each finding prints this command, already
complete, reason to fill in.

```sh
npx ucm deroger Button valeur-en-dur src/Button.variants.ts '#ff0000' --motif "Red imposed by the partner's charter"
```

Only `--motif` and `--par` are options; every other argument is a coordinate,
even when it starts with `--`. The entry takes its `export` from the contract's
`meta.exportedAt` and its author from `--par`, else `git config user.name`: the
waiver stops applying when the contract is exported again. The command exits
with `2` for an unknown component, a kind that cannot be waived, a wrong number
of coordinates, an empty reason, an empty author or an identical entry. Commit
`.ucm/derogations.json` with the pull request.

## Status

**0.x, the public surface is not frozen.** Pin an exact version.

- [Repository and issues](https://github.com/Vassili-g/UCM-Toolkit)
- [MIT licensed](https://github.com/Vassili-g/UCM-Toolkit/blob/main/LICENSE)
