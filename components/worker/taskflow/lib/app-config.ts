/**
 * Single place for product naming so a rename never touches feature code.
 * Read `APP.name` everywhere a product name is shown.
 */
export const APP = {
  name: "工作者模式",
  shortName: "工",
  tagline: "整理任務，掌握進度，完成重要的事。",
  description: "EVON 帳號專屬的私人任務與專案工作區。",
  /** localStorage key prefix; bump the suffix on breaking schema changes. */
  storageNamespace: "evon-worker",
  version: "0.1.0",
} as const;
