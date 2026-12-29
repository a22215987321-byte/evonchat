import { useCallback, useEffect, useRef, useState } from "react";
import { addDoc, collection, doc, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";
import { captureLessonMedia, LESSON_ICE_CONFIG, mediaErrorMessage, stopMedia } from "./englishMedia";

// Off until the participant-only rules have been merged and verified in Firebase.
export const ENGLISH_CALLS_ENABLED = process.env.NEXT_PUBLIC_ENGLISH_CALLS_ENABLED === "true";

export default function useEnglishCall({ db, uid, friendIds = [], enabled = ENGLISH_CALLS_ENABLED }) {
  const [incoming, setIncoming] = useState(null);
  const [call, setCall] = useState(null);
  const [localStream, setLocalStream] = useState(null), [remoteStream, setRemoteStream] = useState(null);
  const [error, setError] = useState("");
  const sessionRef = useRef(null), busyRef = useRef(false), mountedRef = useRef(true);
  const operationRef = useRef(0);
  const invalidateOperation = useCallback(() => { operationRef.current++; }, []);
  const friendKey = JSON.stringify([...friendIds].sort());

  const dispose = useCallback(() => {
    const session = sessionRef.current;
    sessionRef.current = null;
    if (mountedRef.current) { setCall(null); setLocalStream(null); setRemoteStream(null); }
    if (!session) return;
    clearTimeout(session.timer);
    session.unsubscribes.forEach(unsubscribe => unsubscribe());
    session.pc.ontrack = null; session.pc.onicecandidate = null; session.pc.onconnectionstatechange = null;
    session.pc.close(); stopMedia(session.stream);
  }, []);

  const end = useCallback(async () => {
    invalidateOperation();
    const session = sessionRef.current;
    dispose();
    if (session?.published) {
      try { await updateDoc(doc(db, "englishCalls", session.id), { status: "ended", endedAt: serverTimestamp() }); }
      catch { if (mountedRef.current) setError("通話已在本機結束，但未能同步結束狀態。"); }
    }
  }, [db, dispose, invalidateOperation]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      invalidateOperation();
      const session = sessionRef.current;
      dispose();
      if (session?.published) updateDoc(doc(db, "englishCalls", session.id), { status: "ended", endedAt: serverTimestamp() }).catch(() => {});
    };
  }, [db, uid, dispose, invalidateOperation]);

  useEffect(() => {
    if (!enabled || !uid) return;
    const friends = JSON.parse(friendKey);
    return onSnapshot(query(collection(db, "englishCalls"), where("participants", "array-contains", uid)), snapshot => {
      const invitations = snapshot.docs.map(item => ({ ...item.data(), id: item.id }))
        .filter(item => item.calleeId === uid && item.status === "ringing" && friends.includes(item.callerId)
          && item.expiresAt?.toMillis?.() > Date.now());
      setIncoming(invitations.sort((a, b) => b.expiresAt.toMillis() - a.expiresAt.toMillis())[0] || null);
    }, e => setError(mediaErrorMessage(e)));
  }, [db, uid, enabled, friendKey]);

  const createSession = async (id, peerId, operation) => {
    if (typeof RTCPeerConnection === "undefined") throw new Error("此瀏覽器不支援視訊通話。");
    const stream = await captureLessonMedia();
    if (!mountedRef.current || operationRef.current !== operation) { stopMedia(stream); return null; }
    let pc;
    try { pc = new RTCPeerConnection(LESSON_ICE_CONFIG); } catch (e) { stopMedia(stream); throw e; }
    const session = { id, peerId, pc, stream, unsubscribes: [], pendingLocal: [], pendingRemote: [], published: false, descriptionBusy: false };
    sessionRef.current = session;
    setLocalStream(stream); setRemoteStream(null);
    stream.getTracks().forEach(track => pc.addTrack(track, stream));
    const writeCandidate = candidate => addDoc(collection(db, "englishCalls", id, "candidates"), {
      senderId: uid, data: candidate, createdAt: serverTimestamp(),
    });
    session.flush = async () => {
      const candidates = session.pendingLocal.splice(0);
      await Promise.all(candidates.map(writeCandidate));
    };
    pc.onicecandidate = ({ candidate }) => {
      if (!candidate || sessionRef.current !== session) return;
      const data = candidate.toJSON();
      if (!session.published) session.pendingLocal.push(data);
      else writeCandidate(data).catch(() => { if (mountedRef.current) setError("網路連線協商失敗，請結束後重試。"); });
    };
    pc.ontrack = event => { if (sessionRef.current === session) setRemoteStream(event.streams[0]); };
    pc.onconnectionstatechange = () => {
      if (sessionRef.current !== session) return;
      if (pc.connectionState === "connected") { clearTimeout(session.timer); setCall(value => value && ({ ...value, status: "connected" })); }
      if (pc.connectionState === "failed") { setError("無法建立視訊連線。部分網路需要管理員配置 TURN 中繼伺服器。"); void end(); }
    };
    session.timer = setTimeout(() => {
      if (sessionRef.current !== session) return;
      setError("對方未接聽或連線逾時，請稍後再試。"); void end();
    }, 60000);
    return session;
  };

  const setRemote = async (session, description) => {
    if (session.pc.remoteDescription || session.descriptionBusy) return;
    session.descriptionBusy = true;
    try {
      await session.pc.setRemoteDescription(description);
      for (const candidate of session.pendingRemote.splice(0)) await session.pc.addIceCandidate(candidate);
    } finally { session.descriptionBusy = false; }
  };

  const subscribeSession = session => {
    session.unsubscribes.push(onSnapshot(doc(db, "englishCalls", session.id), async snapshot => {
      if (sessionRef.current !== session) return;
      const data = snapshot.data();
      if (!snapshot.exists() || data.status === "ended") { dispose(); return; }
      if (data.callerId === uid && data.answer) {
        try { await setRemote(session, data.answer); }
        catch (e) { setError(mediaErrorMessage(e)); void end(); }
      }
    }, e => { setError(mediaErrorMessage(e)); void end(); }));
    session.unsubscribes.push(onSnapshot(collection(db, "englishCalls", session.id, "candidates"), snapshot => {
      snapshot.docChanges().forEach(change => {
        const candidate = change.doc.data();
        if (change.type !== "added" || candidate.senderId !== session.peerId || sessionRef.current !== session) return;
        if (!session.pc.remoteDescription || session.descriptionBusy) session.pendingRemote.push(candidate.data);
        else session.pc.addIceCandidate(candidate.data).catch(() => setError("網路連線協商失敗，請結束後重試。"));
      });
    }, e => { setError(mediaErrorMessage(e)); void end(); }));
  };

  const start = async peerId => {
    if (!enabled || busyRef.current || sessionRef.current || !friendIds.includes(peerId) || peerId === uid) return;
    busyRef.current = true; setError(""); setCall({ peerId, status: "preparing" });
    const operation = ++operationRef.current;
    try {
      const ref = doc(collection(db, "englishCalls"));
      const session = await createSession(ref.id, peerId, operation);
      if (!session) return;
      const offer = await session.pc.createOffer();
      await session.pc.setLocalDescription(offer);
      if (sessionRef.current !== session) return;
      await setDoc(ref, { callerId: uid, calleeId: peerId, participants: [uid, peerId], status: "ringing",
        offer: { type: offer.type, sdp: offer.sdp }, createdAt: serverTimestamp(), expiresAt: new Date(Date.now() + 120000) });
      session.published = true;
      if (sessionRef.current !== session) { await updateDoc(ref, { status: "ended", endedAt: serverTimestamp() }); return; }
      setCall({ id: ref.id, peerId, status: "ringing" });
      await session.flush(); subscribeSession(session);
    } catch (e) { if (mountedRef.current) setError(mediaErrorMessage(e)); await end(); if (mountedRef.current) setCall(null); }
    finally { busyRef.current = false; }
  };

  const accept = async invitation => {
    if (!enabled || busyRef.current || sessionRef.current || !invitation || invitation.calleeId !== uid
      || !friendIds.includes(invitation.callerId) || invitation.expiresAt.toMillis() <= Date.now()) return;
    busyRef.current = true; setError(""); setIncoming(null); setCall({ peerId: invitation.callerId, status: "preparing" });
    const operation = ++operationRef.current;
    try {
      const session = await createSession(invitation.id, invitation.callerId, operation);
      if (!session) return;
      session.published = true;
      await setRemote(session, invitation.offer);
      const answer = await session.pc.createAnswer(); await session.pc.setLocalDescription(answer);
      if (sessionRef.current !== session) return;
      await updateDoc(doc(db, "englishCalls", invitation.id), { answer: { type: answer.type, sdp: answer.sdp }, status: "active", acceptedAt: serverTimestamp() });
      setCall({ id: invitation.id, peerId: invitation.callerId, status: "connecting" });
      await session.flush(); subscribeSession(session);
    } catch (e) { if (mountedRef.current) setError(mediaErrorMessage(e)); await end(); if (mountedRef.current) setCall(null); }
    finally { busyRef.current = false; }
  };

  const decline = async () => {
    if (!incoming) return;
    try { await updateDoc(doc(db, "englishCalls", incoming.id), { status: "ended", endedAt: serverTimestamp() }); setIncoming(null); }
    catch (e) { setError(mediaErrorMessage(e)); }
  };
  return { enabled, incoming, call, localStream, remoteStream, error, start, accept, decline, end };
}
