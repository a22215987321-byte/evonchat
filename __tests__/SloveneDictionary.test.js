import fs from "node:fs";
import path from "node:path";

const DICT_DIR = path.join(__dirname, "..", "public", "dict-sl");
const EXPECTED_FILES = [
  "a.json", "b.json", "c.json", "c-caron.json", "d.json", "e.json", "f.json",
  "g.json", "h.json", "i.json", "j.json", "k.json", "l.json", "m.json",
  "n.json", "o.json", "p.json", "r.json", "s.json", "s-caron.json", "t.json",
  "u.json", "v.json", "z.json", "z-caron.json", "other.json", "zh-index.json", "SOURCE.md",
];

describe("Slovene dictionary (public/dict-sl)", () => {
  test("contains all 25 A-Z shards, other.json, zh-index.json, and SOURCE.md", () => {
    for (const f of EXPECTED_FILES) {
      expect(fs.existsSync(path.join(DICT_DIR, f))).toBe(true);
    }
  });

  test("total unique headwords exceed 100,000 and key entries are verified cleanly", () => {
    let total = 0;
    const shardNames = EXPECTED_FILES.filter(f => f.endsWith(".json") && f !== "zh-index.json");
    for (const f of shardNames) {
      const data = JSON.parse(fs.readFileSync(path.join(DICT_DIR, f), "utf8"));
      total += Object.keys(data).length;
    }
    expect(total).toBeGreaterThan(100000);

    const m = JSON.parse(fs.readFileSync(path.join(DICT_DIR, "m.json"), "utf8"));
    expect(m.mesto.w).toBe("mésto");
    expect(m.mesto.t).toBe("城市");
    expect(m.mesto.p).toBe("/ˈmèːstɔ/");

    const cc = JSON.parse(fs.readFileSync(path.join(DICT_DIR, "c-caron.json"), "utf8"));
    expect(cc["človek"].w).toBe("člóvek");
    expect(cc["človek"].en).not.toContain("^()");

    const e = JSON.parse(fs.readFileSync(path.join(DICT_DIR, "e.json"), "utf8"));
    expect(e.evro.v).toBe("partial");

    const i = JSON.parse(fs.readFileSync(path.join(DICT_DIR, "i.json"), "utf8"));
    expect(i.izpit.v).toBe("partial");
    expect(i.izpit.p).toBe("待核實");
  });

  test("zh-index resolves Traditional Chinese queries to valid shard keys", () => {
    const zhIndex = JSON.parse(fs.readFileSync(path.join(DICT_DIR, "zh-index.json"), "utf8"));
    expect(zhIndex.length).toBeGreaterThan(8000);
    expect(zhIndex.some(([w, , zh]) => w === "mesto" && zh.includes("城市"))).toBe(true);
    expect(zhIndex.some(([w, , zh]) => w === "Slovenija" && zh === "斯洛維尼亞")).toBe(true);
    expect(zhIndex.some(([w, , zh]) => w === "ljubezen" && zh === "愛")).toBe(true);
  });
});
