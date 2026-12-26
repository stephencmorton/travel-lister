import source from './defaults.yaml?raw';
import type { Category, Template } from './model';
import { parseDefaults } from './yaml';

export interface Defaults {
    categories: Category[];
    templates:  Template[];
}

export const DEFAULTS: Defaults = parseDefaults(source);
