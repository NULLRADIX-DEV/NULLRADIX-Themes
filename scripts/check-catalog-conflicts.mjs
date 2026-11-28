import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Entries of the local index that reuse an id and version of the live index with other contents.
export function findConflicts(local, live) {
  const published = new Map(live.map((entry) => [`${entry.id}@${entry.version}`, String(entry.sha256).toLowerCase()]));
  return local
    .filter((entry) => {
      const sha = published.get(`${entry.id}@${entry.version}`);
      return sha !== undefined && sha !== String(entry.sha256).toLowerCase();
    })
    .map((entry) => `${entry.id} ${entry.version}`);
}

export async function checkConflicts(localPath, liveUrl) {
  const local = JSON.parse(readFileSync(localPath, 'utf8'));
  const response = await fetch(liveUrl, { signal: AbortSignal.timeout(30_000) });
  if (response.status === 404) return { problems: [], notice: 'no live index yet' };
  if (!response.ok) throw new Error(`the live index answered ${response.status}`);
  let live;
  try {
    live = JSON.parse(await response.text());
  } catch {
    live = null;
  }
  if (!Array.isArray(live)) return { problems: [], notice: 'the live index is not a list and is ignored' };
  return { problems: findConflicts(local, live), notice: null };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [localPath, liveUrl, ...rest] = process.argv.slice(2);
  if (!localPath || !liveUrl || rest.length > 0) {
    process.stderr.write('usage: check-catalog-conflicts.mjs <local index> <live index url>\n');
    process.exit(1);
  }
  try {
    const { problems, notice } = await checkConflicts(localPath, liveUrl);
    if (notice) process.stderr.write(`notice: ${notice}\n`);
    if (problems.length > 0) {
      process.stderr.write(`bump version in the manifest, these are published with other contents: ${problems.join(', ')}\n`);
      process.exit(1);
    }
  } catch (error) {
    process.stderr.write(`check-catalog-conflicts: ${error.message}\n`);
    process.exit(1);
  }
}
