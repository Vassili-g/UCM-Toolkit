/**
 * Les tests de l'audit continu tournent avec ceux de la racine.
 *
 * Ils vivent dans `scripts/audit-continu/tests/`, à côté de leur code. Ce
 * fichier les importe après avoir pointé AUDIT_ETAT et AUDIT_CLONE vers un
 * dossier temporaire : un test qui oublierait son dossier écrirait là, et non
 * dans l'état réel de `_local/audit-continu/`.
 */
import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const temporaire = mkdtempSync(join(tmpdir(), "audit-continu-"));
process.env.AUDIT_ETAT = join(temporaire, "etat");
process.env.AUDIT_CLONE = join(temporaire, "clone");

const dossier = resolve(dirname(fileURLToPath(import.meta.url)), "..", "scripts", "audit-continu", "tests");
for (const nom of readdirSync(dossier).filter((n) => n.endsWith(".test.mjs")).sort()) {
  await import(pathToFileURL(join(dossier, nom)).href);
}
