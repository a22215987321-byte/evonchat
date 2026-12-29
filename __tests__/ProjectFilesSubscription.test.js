import { collection, onSnapshot, query, where } from "firebase/firestore";
import { projectFilesRepository } from "../lib/projectFilesRepository";

jest.mock("../lib/firebase", () => ({ db: { synthetic: true } }));
jest.mock("firebase/firestore", () => ({
  collection: jest.fn((db, name) => ({ db, name })),
  where: jest.fn((...args) => ({ where: args })),
  query: jest.fn((...args) => ({ query: args })),
  onSnapshot: jest.fn(), doc: jest.fn(), addDoc: jest.fn(), updateDoc: jest.fn(), deleteDoc: jest.fn(),
}));

test("shared file subscriptions retain owner/project query and deliver cache metadata plus metadata-only confirmation", () => {
  const stop = jest.fn(); onSnapshot.mockReturnValueOnce(stop);
  const receive = jest.fn(), fail = jest.fn();
  expect(projectFilesRepository.subscribe({ uid: "owner", projectId: "default" }, receive, fail)).toBe(stop);
  expect(collection).toHaveBeenCalledWith({ synthetic: true }, "projectFiles");
  expect(where).toHaveBeenCalledWith("uid", "==", "owner"); expect(where).toHaveBeenCalledWith("projectId", "==", "default");
  expect(query).toHaveBeenCalledTimes(1);
  const [, options, next, onError] = onSnapshot.mock.calls[0];
  expect(options).toEqual({ includeMetadataChanges: true }); expect(onError).toBe(fail);
  const docs = [{ id: "safe-id", data: () => ({ id: "wrong-id", uid: "owner", name: "Practice.txt" }) }];
  next({ docs, metadata: { fromCache: true, hasPendingWrites: false } });
  next({ docs, metadata: { fromCache: false, hasPendingWrites: false } });
  expect(receive).toHaveBeenNthCalledWith(1, [{ id: "safe-id", uid: "owner", name: "Practice.txt" }], { fromCache: true, hasPendingWrites: false });
  expect(receive).toHaveBeenNthCalledWith(2, [{ id: "safe-id", uid: "owner", name: "Practice.txt" }], { fromCache: false, hasPendingWrites: false });
});
