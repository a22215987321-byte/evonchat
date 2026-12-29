// One set of item IDs and bilingual labels for settings and dictionary tables.
import { SPANISH_CONJUGATION_GROUPS, SPANISH_CONJUGATION_ITEMS, SPANISH_CONJUGATION_DEFAULT_IDS } from "./spanishConjugationPreferences";

export const CONJUGATION_GROUPS = SPANISH_CONJUGATION_GROUPS;
export const CONJUGATION_ITEMS = SPANISH_CONJUGATION_ITEMS.map(item => ({ ...item, groupId: item.moodId }));
export const DEFAULT_CONJUGATION_IDS = SPANISH_CONJUGATION_DEFAULT_IDS;
export const DEFAULT_CONJUGATION_ITEMS = SPANISH_CONJUGATION_DEFAULT_IDS;
