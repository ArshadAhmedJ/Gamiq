import * as repo from './db/repo.js';
import { hasGamiqLabel } from './jira.js';

// Done gate. Reads the evidence verdict that clustering and "Fixed in build" already stored; it never clusters.
export async function run(args) {
  try {
    await repo.ensureSchema();
    const hotspot = await repo.getHotspotByIssue(args.issue.key);
    if (!hotspot) return { result: true };
    if (hotspot.status === 'verified' || hotspot.status === 'overridden') return { result: true };
    return { result: false, errorMessage: hotspot.gateMessage || 'Set "Fixed in build" in the Hotspot evidence panel first.' };
  } catch (e) {
    // Fail closed for Gamiq bugs, without freezing unrelated issues in the same workflow: only an issue
    // confirmed to be without the Gamiq label passes. If the label cannot be read, it is held too.
    console.error('validator error', e.message);
    const labelled = await hasGamiqLabel(args && args.issue && args.issue.key);
    if (labelled === false) return { result: true };
    return { result: false, errorMessage: 'Gamiq could not check the evidence right now. Try again in a minute.' };
  }
}
