import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { lireApiPublique } from "../src/parite.mjs";

const racinePaquet = fileURLToPath(new URL("..", import.meta.url));

test("une balise <Icon /> écrite dans un attribut JSX compte une occurrence", () => {
  const dossier = mkdtempSync(join(tmpdir(), "ucm-attribut-"));
  try {
    writeFileSync(join(dossier, "Icon.tsx"), "export function Icon() { return null; }\n");
    writeFileSync(join(dossier, "Badge.tsx"), "export function Badge(props: { tone?: string; icon?: unknown; off?: boolean }) { return null; }\n");
    const card = join(dossier, "Card.tsx");
    writeFileSync(card, [
      'import { Icon } from "./Icon";',
      'import { Badge } from "./Badge";',
      "export interface CardProps { tone?: string; disabled?: boolean }",
      "export function Card({ tone, disabled }: CardProps) {",
      "  return <Badge tone={tone} icon={<Icon />} off={disabled} />;",
      "}",
      "",
    ].join("\n"));

    const releve = lireApiPublique([card], racinePaquet).get(card);
    assert.deepEqual(Object.fromEntries(releve.composants), { Badge: 1, Icon: 1 });
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
});
