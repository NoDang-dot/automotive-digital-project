import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAll, DEFAULT_PARAMS } from '../backend/src/services/tco-engine.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const result = runAll(DEFAULT_PARAMS);
const out = path.join(root, 'experimental_output.json');
fs.writeFileSync(out, JSON.stringify(result, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({file:'experimental_output.json',iceTco:result.base.ice.tcoNominal,bevTco:result.base.bev.tcoNominal,delta:result.base.diff.tcoNominal,iceNpv:result.base.ice.tcoNpv,bevNpv:result.base.bev.tcoNpv,breakEven:result.base.breakEven,emissions:result.emissions}, null, 2));
