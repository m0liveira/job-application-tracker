import { extractJob } from './index';
import { SITES } from './sites/index';

(globalThis as unknown as { __jatExtract: () => unknown }).__jatExtract = () =>
  extractJob(document, location.href, SITES);
