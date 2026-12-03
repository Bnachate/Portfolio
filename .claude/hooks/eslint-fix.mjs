// PostToolUse hook: run `eslint --fix` on the file Claude just edited.
// Remaining errors are sent back to Claude (exit 2) so it fixes them right away.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const input = JSON.parse(readFileSync(0, 'utf8'));
const file = input.tool_input?.file_path ?? input.tool_response?.filePath;
if (!file) process.exit(0);

const rel = path.relative(root, path.resolve(root, file)).split(path.sep).join('/');
if (!/^(app|server|scripts|tests|e2e)\/.+\.(ts|tsx|mjs)$/.test(rel)) process.exit(0);

const eslint = path.join(root, 'node_modules', 'eslint', 'bin', 'eslint.js');
const result = spawnSync(process.execPath, [eslint, '--fix', rel], { cwd: root, encoding: 'utf8' });
if (result.status === 0) process.exit(0);

process.stderr.write(`ESLint still reports problems in ${rel} after --fix:\n${result.stdout}${result.stderr}`);
process.exit(2);
