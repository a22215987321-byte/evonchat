import { collection, doc, addDoc, updateDoc, deleteDoc, onSnapshot, query, where } from "firebase/firestore";
import { db } from "./firebase";

// Both libraries share one owner query and one capacity budget.
export const projectFilesRepository = {
  subscribe({ uid, projectId }, onRows, onError) {
    return onSnapshot(query(collection(db, "projectFiles"), where("uid", "==", uid), where("projectId", "==", projectId)),
      { includeMetadataChanges: true },
      snapshot => onRows(snapshot.docs.map(item => ({ ...item.data(), id: item.id })), snapshot.metadata), onError);
  },
  create: data => addDoc(collection(db, "projectFiles"), data),
  update: (id, data) => updateDoc(doc(db, "projectFiles", id), data),
  remove: id => deleteDoc(doc(db, "projectFiles", id)),
};
