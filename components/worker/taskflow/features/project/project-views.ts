/** Shared route metadata must be usable by both server routes and client views. */
export const PROJECT_VIEWS = ["list", "board", "calendar"] as const;
export type ProjectView = (typeof PROJECT_VIEWS)[number];
