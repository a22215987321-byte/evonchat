import fs from "node:fs";
import path from "node:path";
import {
  getSloveneShardKey,
  isValidSloveneQueryStart,
  filterAndSortSloveneEntries,
} from "../lib/sloveneDictionary";

const DICT_DIR = path.join(__dirname, "..", "public", "dict-sl");
const EXPECTED_FILES = [
  "a.json", "b.json", "c.json", "c-caron.json", "d.json", "e.json", "f.json",
  "g.json", "h.json", "i.json", "j.json", "k.json", "l.json", "m.json",
  "n.json", "o.json", "p.json", "r.json", "s.json", "s-caron.json", "t.json",
  "u.json", "v.json", "z.json", "z-caron.json", "other.json", "zh-index.json", "SOURCE.md",
];

describe("Slovene dictionary v2 (public/dict-sl)", () => {
  test("contains all 25 A-Z shards, other.json, zh-index.json, and SOURCE.md", () => {
    for (const f of EXPECTED_FILES) {
      expect(fs.existsSync(path.join(DICT_DIR, f))).toBe(true);
    }
  });

  test("total headwords > 102,000, Sloleks accents/IPA > 35,000, and zero Template leaks", () => {
    let total = 0;
    let withAccent = 0;
    let withIpa = 0;
    const shardNames = EXPECTED_FILES.filter(f => f.endsWith(".json") && f !== "zh-index.json");
    for (const f of shardNames) {
      const raw = fs.readFileSync(path.join(DICT_DIR, f), "utf8");
      expect(raw).not.toContain("Template:");
      const data = JSON.parse(raw);
      for (const entry of Object.values(data)) {
        total++;
        if (entry.w) withAccent++;
        if (entry.p && entry.p !== "待核實") withIpa++;
      }
    }
    expect(total).toBeGreaterThan(102000);
    expect(withAccent).toBeGreaterThan(35000);
    expect(withIpa).toBeGreaterThan(35000);
  });

  test("restored core words (mama, tata, ata, oprosti, midva, kateri, je, ni, so, bo) are accurate", () => {
    const load = (name) => JSON.parse(fs.readFileSync(path.join(DICT_DIR, name), "utf8"));
    const a = load("a.json");
    const b = load("b.json");
    const cc = load("c-caron.json");
    const d = load("d.json");
    const e = load("e.json");
    const i = load("i.json");
    const j = load("j.json");
    const k = load("k.json");
    const m = load("m.json");
    const n = load("n.json");
    const o = load("o.json");
    const s = load("s.json");
    const t = load("t.json");
    const v = load("v.json");
    const zc = load("z-caron.json");

    expect(m.mama.w).toBe("máma");
    expect(m.mama.p).toBe("/ˈmaːma/");
    expect(m.mama.t).toContain("媽媽");

    expect(t.tata.w).toBe("táta");
    expect(t.tata.t).toContain("爸爸");

    expect(a.ata.w).toBe("áta");
    expect(a.ata.t).toContain("爸爸");
    expect(a.ata.t).not.toContain("阿陶");

    expect(d.dedek.w).toBe("dédek");
    expect(d.dedek.t).toContain("爺爺");

    expect(o.oprosti.w).toBe("oprostí");
    expect(o.oprosti.t).toContain("對不起");

    expect(m.midva.w).toBe("mídva");
    expect(v.vidva.w).toBe("vídva");
    expect(o.onadva.w).toBe("ónadva");
    expect(k.kateri.w).toBe("katéri");

    expect(j.je.s).toBe("v");
    expect(n.ni.s).toBe("v");
    expect(n.ni.en).not.toContain("metallic element");
    expect(s.so.s).toBe("v");
    expect(b.bo.s).toBe("v");
    expect(s.sem.s).toBe("v");
    expect(zc["živjo"].t).toContain("嗨");

    expect(m.mesto.w).toBe("mésto");
    expect(m.mesto.t).toBe("城市");
    expect(m.mesto.p).toBe("/ˈmèːstɔ/");
    expect(cc["človek"].w).toBe("člóvek");
    expect(cc["človek"].en).not.toContain("^()");
    expect(e.evro.v).toBe("partial");
    expect(i.izpit.v).toBe("partial");
    expect(i.izpit.p).toBe("待核實");
  });

  test("accented Slovene search queries (màma, máma, ávto, óče, ŕž, čáj) route and rank #1", () => {
    for (const q of ["màma", "máma", "mama", "ávto", "óče", "úlica", "êna", "ŕž", "ọ́če", "ȃta", "čáj", "šóla", "žénska"]) {
      expect(isValidSloveneQueryStart(q)).toBe(true);
    }
    expect(getSloveneShardKey("màma")).toBe("m");
    expect(getSloveneShardKey("ávto")).toBe("a");
    expect(getSloveneShardKey("óče")).toBe("o");
    expect(getSloveneShardKey("ŕž")).toBe("r");
    expect(getSloveneShardKey("čáj")).toBe("č");

    const mShard = JSON.parse(fs.readFileSync(path.join(DICT_DIR, "m.json"), "utf8"));
    expect(filterAndSortSloveneEntries(mShard, "màma")[0][0]).toBe("mama");
    expect(filterAndSortSloveneEntries(mShard, "máma")[0][0]).toBe("mama");
    expect(filterAndSortSloveneEntries(mShard, "mama")[0][0]).toBe("mama");

    const ccShard = JSON.parse(fs.readFileSync(path.join(DICT_DIR, "c-caron.json"), "utf8"));
    expect(filterAndSortSloveneEntries(ccShard, "čáj")[0][0]).toBe("čaj");
  });

  test("zh-index resolves Traditional Chinese queries to valid shard keys", () => {
    const zhIndex = JSON.parse(fs.readFileSync(path.join(DICT_DIR, "zh-index.json"), "utf8"));
    expect(zhIndex.length).toBeGreaterThan(9000);
    expect(zhIndex.some(([w, , zh]) => w === "mama" && zh.includes("媽媽"))).toBe(true);
    expect(zhIndex.some(([w, , zh]) => w === "tata" && zh.includes("爸爸"))).toBe(true);
    expect(zhIndex.some(([w, , zh]) => w === "mesto" && zh.includes("城市"))).toBe(true);
    expect(zhIndex.some(([w, , zh]) => w === "Slovenija" && zh === "斯洛維尼亞")).toBe(true);
    expect(zhIndex.some(([w, , zh]) => w === "ljubezen" && zh === "愛")).toBe(true);
  });
});
