import {
  normalizeWorkspaceLayout, normalizeWorkspaceBlocks, visibleWorkspaceBlocks,
  migrateWorkspaceBlocks, chooseWorkspaceBlock,
} from "../lib/workspaceLayout";

const panes = () => ({
  A: { tabs: ["conversations", "private:one"], active: "private:one" },
  B: { tabs: ["feed", "audio"], active: "audio" },
  C: { tabs: ["private:two", "calendar"], active: "calendar" },
  D: { tabs: ["aiChat", "private:three"], active: "private:three" },
});
const allKeys = blocks => Object.values(blocks).flatMap(block => block.tabs);

test("visible panes have safe layout fallbacks and fresh arrays", () => {
  expect(visibleWorkspaceBlocks("single")).toEqual(["A"]);
  expect(visibleWorkspaceBlocks("split")).toEqual(["A", "B"]);
  expect(visibleWorkspaceBlocks("quad")).toEqual(["A", "B", "C", "D"]);
  expect(normalizeWorkspaceLayout("broken")).toBe("split");
  expect(visibleWorkspaceBlocks(null)).toEqual(["A", "B"]);
  const ids = visibleWorkspaceBlocks("quad"); ids.pop();
  expect(visibleWorkspaceBlocks("quad")).toHaveLength(4);
});

test("single merges all tabs without duplicates and preserves the focused selection", () => {
  const original = panes(), snapshot = JSON.stringify(original);
  const result = migrateWorkspaceBlocks(original, "single", "D");
  expect(result.A.tabs).toEqual(allKeys(original));
  expect(result.A.active).toBe("private:three");
  for (const id of ["B", "C", "D"]) expect(result[id]).toEqual({ tabs: [], active: null });
  expect(JSON.stringify(original)).toBe(snapshot);
});

test("single retains A active if there is no valid focused selection", () => {
  expect(migrateWorkspaceBlocks(panes(), "single", "invalid").A.active).toBe("private:one");
  const original = panes(); original.D = { tabs: [], active: null };
  expect(migrateWorkspaceBlocks(original, "single", "D").A.active).toBe("private:one");
});

test("split merges C into A and D into B without losing private chats", () => {
  const original = panes();
  const result = migrateWorkspaceBlocks(original, "split", "C");
  expect(result.A.tabs).toEqual([...original.A.tabs, ...original.C.tabs]);
  expect(result.B.tabs).toEqual([...original.B.tabs, ...original.D.tabs]);
  expect(result.A.active).toBe("calendar");
  expect(result.B.active).toBe("audio");
  expect(result.C).toEqual({ tabs: [], active: null });
  expect(result.D).toEqual({ tabs: [], active: null });
  expect(new Set(allKeys(result))).toEqual(new Set(allKeys(original)));
  expect(migrateWorkspaceBlocks(original, "split", "D").B.active).toBe("private:three");
});

test("quad preserves existing panes and creates empty additional panes", () => {
  const original = { A: panes().A, B: panes().B };
  const result = migrateWorkspaceBlocks(original, "quad");
  expect(result.A).toEqual(original.A);
  expect(result.B).toEqual(original.B);
  expect(result.C).toEqual({ tabs: [], active: null });
  expect(result.D).toEqual({ tabs: [], active: null });
  expect(result.A.tabs).not.toBe(original.A.tabs);
  expect(migrateWorkspaceBlocks(panes(), "quad")).toEqual(panes());
});

test("repeated layout changes keep every tab key exactly once", () => {
  const original = panes();
  let result = original;
  for (const layout of ["quad", "split", "single", "quad", "split", "single"]) {
    result = migrateWorkspaceBlocks(result, layout, "A");
    expect(allKeys(result)).toHaveLength(allKeys(original).length);
    expect(new Set(allKeys(result))).toEqual(new Set(allKeys(original)));
  }
});

test("unexpected block data and duplicate tabs normalize without throwing", () => {
  const malformed = {
    A: { tabs: ["conversations", "conversations", null, 4, "", "  ", "private:one"], active: "missing" },
    B: { tabs: ["private:one", "feed"], active: "feed" },
    C: { tabs: "not-an-array", active: "calendar" },
    D: null,
  };
  expect(normalizeWorkspaceBlocks(malformed)).toEqual({
    A: { tabs: ["conversations", "private:one"], active: "conversations" },
    B: { tabs: ["feed"], active: "feed" },
    C: { tabs: [], active: null }, D: { tabs: [], active: null },
  });
  for (const invalid of [null, undefined, false, 3, "string", []]) {
    expect(migrateWorkspaceBlocks(invalid, "quad")).toEqual({
      A: { tabs: [], active: null }, B: { tabs: [], active: null },
      C: { tabs: [], active: null }, D: { tabs: [], active: null },
    });
  }
});

test("preferences ignore inherited properties and do not invoke accessors", () => {
  const getter = jest.fn(() => { throw new Error("must not invoke"); });
  const corrupt = Object.create({ A: panes().A });
  Object.defineProperty(corrupt, "B", { get: getter });
  corrupt.C = { active: "calendar" };
  Object.defineProperty(corrupt.C, "tabs", { get: getter });
  corrupt.D = { tabs: ["private:four", , "feed"] };
  Object.defineProperty(corrupt.D.tabs, "1", { get: getter, enumerable: true });
  expect(allKeys(normalizeWorkspaceBlocks(corrupt))).toEqual(["private:four", "feed"]);
  expect(getter).not.toHaveBeenCalled();
});

test("choose pane reuses an existing tab and maps hidden tabs after migration", () => {
  expect(chooseWorkspaceBlock(panes(), "audio", "quad", "C")).toBe("B");
  expect(chooseWorkspaceBlock(panes(), "calendar", "split", "D")).toBe("A");
  expect(chooseWorkspaceBlock(panes(), "private:three", "split", "A")).toBe("B");
  expect(chooseWorkspaceBlock(panes(), "private:three", "single", "D")).toBe("A");
});

test("new panes follow layout and valid focused pane, with traditional split defaults", () => {
  expect(chooseWorkspaceBlock({}, "conversations", "split", "B")).toBe("A");
  expect(chooseWorkspaceBlock({}, "private:new", "split", "B")).toBe("A");
  expect(chooseWorkspaceBlock({}, "calendar", "split", "A")).toBe("B");
  expect(chooseWorkspaceBlock({}, "calendar", "quad", "D")).toBe("D");
  expect(chooseWorkspaceBlock({}, "private:new", "quad", "C")).toBe("C");
  expect(chooseWorkspaceBlock({}, "calendar", "quad", "invalid")).toBe("B");
  expect(chooseWorkspaceBlock(null, null, "broken", null)).toBe("B");
  expect(chooseWorkspaceBlock({}, "calendar", "single", "D")).toBe("A");
});
