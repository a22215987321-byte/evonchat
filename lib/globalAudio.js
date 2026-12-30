// 全域音頻播放器橋接層：由 pages/_app.js 頂層掛載唯一一個 FloatingAudioPlayer，
// 確保在 EvonChat 內切換路由（/、/feed、/profile/[uid]、/worker 等）時不卸載
// <audio> 元素、音樂不會中斷；同時在單獨掛載 ChatRoom 的測試環境中可平滑退回本地播放器。
let controller = null;

export function registerGlobalAudioController(next) {
  controller = next;
  return () => {
    if (controller === next) controller = null;
  };
}

export function hasGlobalAudioHost() {
  return Boolean(controller);
}

export function playGlobalAudioQueue(tracks, startIndex = 0) {
  if (!controller) return false;
  controller.playQueue(tracks, startIndex);
  return true;
}

export function ensureGlobalAudioOpen() {
  if (!controller) return false;
  controller.ensureOpen();
  return true;
}
