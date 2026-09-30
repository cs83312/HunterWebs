// Manual run of the nightly job: `npm run nightly -w jobs`.
import { serverDb } from '../../shared/env';
import { runNightly } from './run';

const result = await runNightly(serverDb(process.env));
console.log(JSON.stringify(result));
if (!result.ok) process.exitCode = 1;
