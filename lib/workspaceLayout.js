export const WORKSPACE_BLOCK_IDS = Object.freeze(["A", "B", "C", "D"]);
export const WORKSPACE_LAYOUTS = Object.freeze(["single", "split", "quad"]);

export function normalizeWorkspaceLayout(layout) {
  return WORKSPACE_LAYOUTS.includes(layout) ? layout : "split";
}

export function visibleWorkspaceBlocks(layout) {
  const normalized = normalizeWorkspaceLayout(layout);
  return normalized === "single" ? ["A"] : normalized === "quad" ? [...WORKSPACE_BLOCK_IDS] : ["A", "B"];
}

// Read only plain own values. Corrupt preferences must not execute accessors or
// make the workspace disappear. A fresh object also keeps callers immutable.
function ownValue(object, key, allowArray = false) {
  if (!object || typeof object !== "object" || (!allowArray && Array.isArray(object))) return undefined;
  try {
    const descriptor = Object.getOwnPropertyDescriptor(object, key);
    return descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value") ? descriptor.value : undefined;
  } catch {
    return undefined;
  }
}

function validTabKey(key) {
  return typeof key === "string" && key.trim().length > 0;
}

export function normalizeWorkspaceBlocks(blocks) {
  const result = {};
  const seen = new Set();
  for (const id of WORKSPACE_BLOCK_IDS) {
    const source = ownValue(blocks, id);
    const sourceTabs = ownValue(source, "tabs");
    const tabs = [];
    if (Array.isArray(sourceTabs)) {
      // Only existing numeric entries, in array order; sparse/accessor values
      // and arbitrary properties do not become tabs.
      let indices = [];
      try { indices = Object.keys(sourceTabs).filter(index => /^(0|[1-9]\d*)$/.test(index) && Number(index) < 4294967295); } catch { /* Unreadable stored array falls back to an empty pane. */ }
      for (const index of indices) {
        const key = ownValue(sourceTabs, index, true);
        if (!validTabKey(key) || seen.has(key)) continue;
        seen.add(key);
        tabs.push(key);
      }
    }
    const sourceActive = ownValue(source, "active");
    result[id] = { tabs, active: tabs.includes(sourceActive) ? sourceActive : tabs[0] || null };
  }
  return result;
}

function mergeBlocks(blocks, ids, focusedBlock) {
  const tabs = ids.flatMap(id => blocks[id].tabs);
  const focusedActive = ids.includes(focusedBlock) ? blocks[focusedBlock].active : null;
  const active = focusedActive || ids.map(id => blocks[id].active).find(key => key != null) || null;
  return { tabs, active };
}

// Switching layout moves tabs rather than closing them. Selecting a smaller
// layout never drops private chats or another pane's selected tab.
export function migrateWorkspaceBlocks(blocks, layout, focusedBlock) {
  const normalized = normalizeWorkspaceBlocks(blocks);
  const nextLayout = normalizeWorkspaceLayout(layout);
  if (nextLayout === "quad") return normalized;
  if (nextLayout === "single") {
    return {
      A: mergeBlocks(normalized, WORKSPACE_BLOCK_IDS, focusedBlock),
      B: { tabs: [], active: null }, C: { tabs: [], active: null }, D: { tabs: [], active: null },
    };
  }
  return {
    A: mergeBlocks(normalized, ["A", "C"], focusedBlock),
    B: mergeBlocks(normalized, ["B", "D"], focusedBlock),
    C: { tabs: [], active: null }, D: { tabs: [], active: null },
  };
}

export function chooseWorkspaceBlock(blocks, key, layout, focusedBlock) {
  const normalizedLayout = normalizeWorkspaceLayout(layout);
  const visible = visibleWorkspaceBlocks(normalizedLayout);
  const migrated = migrateWorkspaceBlocks(blocks, normalizedLayout, focusedBlock);
  if (validTabKey(key)) {
    const existing = visible.find(id => migrated[id].tabs.includes(key));
    if (existing) return existing;
  }
  if (normalizedLayout === "single") return "A";
  if (normalizedLayout === "quad" && visible.includes(focusedBlock)) return focusedBlock;
  return typeof key === "string" && (key === "conversations" || key.startsWith("private:")) ? "A" : "B";
}
