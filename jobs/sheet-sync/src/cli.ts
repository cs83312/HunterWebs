// Local / manual run: `npm run sync:sheet -w jobs` (reads env from the shell).
import { runSheetSyncFromEnv } from './google';

const result = await runSheetSyncFromEnv(process.env);
console.log(JSON.stringify(result));
if (result.skipped) process.exitCode = 1;
