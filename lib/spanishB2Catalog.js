import { B2_CORE_ENTRIES, B2_CORE_META } from "./spanishB2CoreVerbs.js";
import { B2_CATEGORY2_ENTRIES } from "./spanishB2Category2.js";
import { B2_CATEGORY3_ENTRIES } from "./spanishB2Category3.js";
import { B2_CATEGORY4_ENTRIES } from "./spanishB2Category4.js";
import { B2_CATEGORY5_ENTRIES } from "./spanishB2Category5.js";
import { B2_CATEGORY6_ENTRIES } from "./spanishB2Category6.js";
import { B2_CATEGORY7_ENTRIES } from "./spanishB2Category7.js";
import { B2_CATEGORY8_ENTRIES } from "./spanishB2Category8.js";

export const B2_CATEGORIES = [
  { id: 1, title: B2_CORE_META.category, titleEs: B2_CORE_META.categoryEs, entries: B2_CORE_ENTRIES },
  { id: 2, title: "因果關係、假設與條件推演", titleEs: "Causa, consecuencia e hipótesis", entries: B2_CATEGORY2_ENTRIES },
  { id: 3, title: "職場營運、專案管理與經濟", titleEs: "Ámbito laboral, gestión y economía", entries: B2_CATEGORY3_ENTRIES },
  { id: 4, title: "複雜情緒、心理狀態與個性反應", titleEs: "Psicología, matices emocionales y carácter", entries: B2_CATEGORY4_ENTRIES },
  { id: 5, title: "社會議題、環境、法律與公民生活", titleEs: "Sociedad, medio ambiente y leyes", entries: B2_CATEGORY5_ENTRIES },
  { id: 6, title: "科技、媒體與資訊處理", titleEs: "Tecnología, medios y datos", entries: B2_CATEGORY6_ENTRIES },
  { id: 7, title: "狀態轉變、程度增減與過程", titleEs: "Transformación, aumento y disminución", entries: B2_CATEGORY7_ENTRIES },
  { id: 8, title: "固定介系詞搭配動詞", titleEs: "Verbos con preposición de régimen", entries: B2_CATEGORY8_ENTRIES },
];

export const B2_ALL_ENTRIES = B2_CATEGORIES.flatMap(category => category.entries);
export const B2_CATALOG_META = {
  title: B2_CORE_META.title,
  completedCategories: B2_CATEGORIES.length,
  totalCategories: B2_CORE_META.totalCategories,
  note: "這是參考 PCIC／DELE B2 溝通能力編排的學習建議，不是官方固定新增或必考動詞名單。同一動詞可能跨級學習；本清單著重進階用法、語氣與搭配。",
};

export const B2_DEFAULT_CATEGORY = 2;

export function getB2Category(value) {
  return B2_CATEGORIES.find(category => String(category.id) === String(value)) || B2_CATEGORIES.find(category => category.id === B2_DEFAULT_CATEGORY);
}
