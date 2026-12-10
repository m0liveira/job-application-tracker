import type { SiteExtractor } from '../types';
import { greenhouse } from './greenhouse';
import { indeed } from './indeed';
import { lever } from './lever';
import { linkedin } from './linkedin';
import { workday } from './workday';

export const SITES: SiteExtractor[] = [linkedin, indeed, greenhouse, lever, workday];
