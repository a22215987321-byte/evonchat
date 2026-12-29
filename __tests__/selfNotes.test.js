import { createSelfNotesContact, getSelfNoteSaveState, SELF_NOTES_LABEL } from "../lib/selfNotes";

describe("the virtual self notes contact", () => {
  test("uses the authenticated identity and only copies display fields", () => {
    const profile = Object.freeze({
      uid: "different-profile", nickname: "Other display name", isSelfNotes: false,
      avatar: "🙂", avatarImage: "/synthetic-avatar.png", color: "#123456",
      friends: ["synthetic-peer"], blocked: ["synthetic-blocked"], role: "admin",
    });

    expect(createSelfNotesContact("synthetic-self", profile)).toEqual({
      uid: "synthetic-self", nickname: SELF_NOTES_LABEL, isSelfNotes: true,
      avatar: "🙂", avatarImage: "/synthetic-avatar.png", color: "#123456",
    });
    expect(profile.friends).toEqual(["synthetic-peer"]);
  });

  test.each([undefined, null, "", "   ", 123])("does not invent a contact without an authenticated uid: %p", uid => {
    expect(createSelfNotesContact(uid)).toBeNull();
  });

  test.each([undefined, null, { avatar: {}, avatarImage: [], color: false }])("uses safe display defaults for %p", profile => {
    expect(createSelfNotesContact("synthetic-self", profile)).toEqual({
      uid: "synthetic-self", nickname: "自己（筆記）", isSelfNotes: true,
      avatar: "📝", avatarImage: "", color: "var(--accent)",
    });
  });
});

describe("self note save status", () => {
  const mine = { senderId: "synthetic-self", createdAt: { seconds: 1 } };

  test("distinguishes a pending write from an explicitly acknowledged write", () => {
    expect(getSelfNoteSaveState({ ...mine, _hasPendingWrites: true }, "synthetic-self", "synthetic-self")).toBe("saving");
    expect(getSelfNoteSaveState({ ...mine, _hasPendingWrites: false }, "synthetic-self", "synthetic-self")).toBe("saved");
  });

  test.each([undefined, null, 0, 1, "false", "true"])("does not infer a saved state from unknown metadata %p", pending => {
    expect(getSelfNoteSaveState({ ...mine, _hasPendingWrites: pending }, "synthetic-self", "synthetic-self")).toBeNull();
  });

  test("does not infer a saved state from a timestamp alone", () => {
    expect(getSelfNoteSaveState(mine, "synthetic-self", "synthetic-self")).toBeNull();
  });

  test.each([true, false])("never presents another person's conversation or message as a saved self note (%p)", pending => {
    expect(getSelfNoteSaveState({ ...mine, _hasPendingWrites: pending }, "synthetic-self", "synthetic-peer")).toBeNull();
    expect(getSelfNoteSaveState({ senderId: "synthetic-peer", _hasPendingWrites: pending }, "synthetic-self", "synthetic-self")).toBeNull();
  });

  test("does not show a receipt for a recalled note, absent message, or absent account", () => {
    expect(getSelfNoteSaveState({ ...mine, recalled: true, _hasPendingWrites: false }, "synthetic-self", "synthetic-self")).toBeNull();
    expect(getSelfNoteSaveState(null, "synthetic-self", "synthetic-self")).toBeNull();
    expect(getSelfNoteSaveState({ senderId: "", _hasPendingWrites: false }, "", "")).toBeNull();
  });
});
