/** Label replied threads that have no label yet (or new replies since the last AI label). */
import { classifyPending } from "../src/lib/classify";

const r = await classifyPending();
console.log(`${r.labelled}/${r.pending} threads labelled`);
process.exit(0);
