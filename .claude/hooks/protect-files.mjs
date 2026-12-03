// PreToolUse hook: never let Claude edit secrets (.env*) or the npm lock file.
// .env.example is allowed: it holds no secrets and documents the variables.
import { readFileSync } from 'node:fs';
import path from 'node:path';

const input = JSON.parse(readFileSync(0, 'utf8'));
const file = input.tool_input?.file_path;
if (!file) process.exit(0);

const name = path.basename(file);
const reason =
  name === 'package-lock.json'
    ? 'package-lock.json ne se modifie pas à la main : passe par `npm install <paquet>` pour qu’il reste cohérent.'
    : name.startsWith('.env') && name !== '.env.example'
      ? `${name} contient des secrets : Brahim le modifie lui-même. Mets à jour .env.example si une variable change.`
      : null;

if (reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason },
    }),
  );
}
