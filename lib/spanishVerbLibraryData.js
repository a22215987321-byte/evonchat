// Stored, sentence-specific analyses. No network request or runtime AI analysis.
import data from '../data/spanish-verb-library.json';

export const VERBS = data.VERBS;
export const USAGES = data.USAGES;
export const EXAMPLES = data.EXAMPLES;
export const CONTENT_METADATA = data.CONTENT_METADATA;
export const VERB_BY_ID = Object.fromEntries(VERBS.map(verb => [verb.id, verb]));
export const EXAMPLE_BY_ID = Object.fromEntries(EXAMPLES.map(example => [example.id, example]));
