import { useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import FriendInfoView from '../components/FriendInfoView';
import ChatMobileTabBar from '../components/ChatMobileTabBar';

const FRIENDS = [
  { uid: 'preview-friend-one', nickname: '懶人', avatar: '🧑🏻', color: '#d9eff5', status: 'away' },
  { uid: 'preview-friend-two', nickname: '舊好友', avatar: '🙂', color: '#ede9fb', status: 'online' },
];
// Anonymous, in-memory fixture. The real details component uses this repository
// instead of opening a Firestore subscription or saving production data.
export default function FriendInfoPreview() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [details, setDetails] = useState(true);
  const [friendIndex, setFriendIndex] = useState(0);
  const [profile, setProfile] = useState({ friends: FRIENDS.map(friend => friend.uid), friendSinceDates: {} });
  const repository = useMemo(() => ({
    subscribe(myUid, friendUid, onValue) {
      onValue(friendUid === FRIENDS[0].uid ? '2026-10-01' : null);
      return () => {};
    },
    async saveDate(myUid, friendUid, value) {
      setProfile(previous => ({ ...previous, friendSinceDates: { ...previous.friendSinceDates, [friendUid]: value } }));
    },
  }), []);
  return <>
    <Head><title>好友資料預覽</title><meta name="robots" content="noindex,nofollow" /></Head>
    <style>{`
      html, body, #__next { height: 100%; margin: 0; overflow: hidden; }
      .friend-preview { height: 100dvh; max-width: 980px; margin: auto; display: flex; flex-direction: column; background: var(--bg); }
      .friend-preview-content { display: flex; flex: 1; min-height: 0; overflow: hidden; }
      .friend-preview .cr-tabbar { position: static; flex-shrink: 0; }
      .friend-preview-chat { padding: 24px; display: flex; flex-direction: column; gap: 18px; }
      .friend-preview-chat button { min-height: 44px; border: 1px solid var(--border); background: var(--panel); color: var(--text); border-radius: 10px; padding: 8px 16px; }
    `}</style>
    {ready && <main className="friend-preview">
      <div className="friend-preview-content">
        {details ? <FriendInfoView friend={FRIENDS[friendIndex]} myUid="preview-me" myProfile={profile} messages={[]} myGroups={[{ id: 'preview-group', name: 'test', avatar: '👥', members: ['preview-me', ...FRIENDS.map(friend => friend.uid)] }]}
          myBlocked={[]} onClose={() => setDetails(false)} showProfileLink friendshipRepository={repository} />
          : <section className="friend-preview-chat"><strong>{FRIENDS[friendIndex].nickname}</strong>
            <button onClick={() => setDetails(true)}>好友資料</button>
            <button onClick={() => { setFriendIndex(index => 1 - index); setDetails(true); }}>切換好友</button>
          </section>}
      </div>
      <ChatMobileTabBar activeTab="home" onSelectHome={() => setDetails(false)} onSelectAi={() => setDetails(false)} onOpenProfile={() => setDetails(false)} />
    </main>}
  </>;
}

export function getServerSideProps() {
  return process.env.NODE_ENV === 'production' ? { notFound: true } : { props: {} };
}
