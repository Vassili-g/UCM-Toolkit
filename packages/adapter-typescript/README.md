# @ucm-kit/adapter-typescript

Optional adapter for TypeScript repositories that consume UCM contracts. It adds
static parity between contracts and code, and types generated from the
contracts. It lives outside
[`@ucm-kit/core`](https://www.npmjs.com/package/@ucm-kit/core) because it
depends on the TypeScript compiler, a 23 MB dependency.

```sh
npm install --save-dev --save-exact @ucm-kit/adapter-typescript@0.3.201 @ucm-kit/cli@0.4.201
npx ucm-typescript          # generates the types from the contracts
npx --no-install ucm check  # checks the contracts, parity included
```

Requires Node 22 or later, a `tsconfig.json` at the repository root, and a
`ucm.config.json` or the default paths.

## Static parity

`ucm check` discovers this package when it is installed in the repository, and
compares each contract to the component that implements it. Six gaps are
reported:

| Gap | What it means |
|---|---|
| Missing prop | The contract declares a prop the component's public API does not expose |
| Incompatible type | A `boolean` prop is typed as something else, a text prop only accepts numbers or booleans, or an enum prop accepts neither its words nor its numbers |
| Value the code does not offer | The contract publishes an enum value the declared union leaves out |
| Unused boolean | A `boolean` prop is declared but never read by the component |
| Unused enum | An enum prop is declared but never read by the component |
| Wrong composition cardinality | A declared dependency is rendered a different number of times than the contract says |

Props are read with the TypeScript type checker; compositions are counted by
their occurrences in JSX. The props of `Button.tsx` come from an interface or a
type alias named `ButtonProps`. The component is the function named `Button`,
or the file's default export. A prop counts as read whether it is destructured
in the signature or from `props` in the body.

An enum with one value may be omitted from the code or left unread. Enums with
two or more values must be declared and used.
An enum with two or more values and no contract `default` must be required in
the interface. The screen using the component chooses its value.

An internal piece with no `<Piece>Props` interface is checked through the props
exposed on its host. An unresolved piece declaration remains a reading limit.

## The convention composition counting assumes

The count is one occurrence per JSX tag of the imported component, written
directly in the component or in a local function of the same file. The
cardinality message states this form (`FORME_DU_COMPTAGE`, published as
`formeDuComptage` on the parity result).

**Counting is static: a dependency rendered by a loop is not counted.** Keep
every occurrence explicit in the source, and neutralise in place the one a given
view does not show, rather than removing it. Otherwise a list built with
`.map()` reports a cardinality gap the contract did not intend. No opt-out
exists for a single component.

## What it does not measure

Type comparison covers `boolean`, `string` and enum props. `icon`,
`instance-swap` and `slot` props are checked for presence and never for type.

A wider type that still accepts the contract is not reported:

- `boolean | "indeterminate"` for a `boolean` prop;
- `ReactNode`, or any union that contains text, for a `string` prop;
- `1 | 2 | 3` or `number` for an enum whose values are all numbers;
- `boolean` for an enum whose values are `true` and `false`. A third value in the
  contract makes `boolean` incompatible.

Enum values are compared with the **declared union only**. A union smaller than
the contract is reported; a union that accepts more is not. On a widened type
such as `string`, nothing is reported.

What the component does with a value is not checked: a `switch` with a
`default`, a partial mapping table, or a value forwarded to a child all pass. A
contract describes the views that exist, not the logic that picks one.

A component can be a function or a class. A prop that only one branch of a union
declares counts as optional.

A prop relayed through `{...rest}` without being read is reported as unused.

Nothing here executes a render. A repository without this adapter receives none
of these messages, so their **absence proves nothing** there.

## Generated types

```sh
npx ucm-typescript             # writes to src/generated/contracts/
npx ucm-typescript --out <dir>
```

The command reads the contracts under the `components` folder of
`ucm.config.json`, and writes one `<Component>.ts` per contract that has enum
props. Each file exports one union per enum prop, such as `ButtonVariant`, and
`ButtonVariantProps`, the combinations of variant axes that exist in Figma. Type
a component's props against these unions rather than against a hand-copied
list, and run the command again after each export. An unreadable contract is
skipped and named; `ucm check` reports why.

For a contract with internal pieces, the generated `<Component>Props` interface
makes an enum with two or more values and no `default` required. Other members
remain optional.

Slot and instance-swap props are typed `unknown`, because the adapter checks
their presence only (see "What it does not measure"). Extend the generated
props and give them the type your component accepts:

```ts
import type { CardProps } from './generated/contracts/Card';

interface MyCardProps extends CardProps {
  header?: ReactNode; // slot prop, `unknown` in CardProps
  icon?: ComponentType; // instance-swap prop, `unknown` in CardProps
}
```

## Code reader for modules

`@ucm-kit/adapter-typescript/usages` serves one name, `lecteurDuCode`, which
reads the strings, style declarations and `--name` variables a `.ts` or `.tsx`
component writes. Pass it to `preparerControle` from `@ucm-kit/core/modules`,
which judges them. Every change to it is written in
[CHANGELOG.md](./CHANGELOG.md).

## Status

**0.x, the public surface is not frozen.** Pin an exact version, without `^`.

- [Repository and issues](https://github.com/Vassili-g/UCM-Toolkit)
- [MIT licensed](https://github.com/Vassili-g/UCM-Toolkit/blob/main/LICENSE)
