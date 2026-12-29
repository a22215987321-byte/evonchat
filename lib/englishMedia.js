// Capture only after a user clicks. Never request a camera on page load.
export async function captureLessonMedia(source = "camera") {
  if (typeof navigator === "undefined" || !navigator.mediaDevices) {
    throw new Error("請使用 HTTPS 網站，並允許攝影機與麥克風。");
  }
  if (source === "screen") {
    if (!navigator.mediaDevices.getDisplayMedia) throw new Error("此瀏覽器不支援分享螢幕，請改用攝影機。");
    return navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
  }
  if (!navigator.mediaDevices.getUserMedia) throw new Error("此瀏覽器不支援視訊通話。");
  return navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: true });
}

export function mediaErrorMessage(error) {
  if (error?.name === "NotAllowedError") return "無法取得攝影機或麥克風權限，請在瀏覽器設定中允許後重試。";
  if (error?.name === "NotFoundError") return "找不到攝影機或麥克風，請確認裝置已連接。";
  if (error?.name === "NotReadableError") return "攝影機或麥克風可能正在被其他程式使用。";
  if (error?.code === "permission-denied") return "通話權限尚未開通，請聯絡管理員套用英語通話規則。";
  return error?.message?.startsWith("請使用") || error?.message?.startsWith("此瀏覽器") ? error.message : "連線失敗，請稍後再試。";
}

export function stopMedia(stream) { stream?.getTracks().forEach(track => track.stop()); }
export const LESSON_ICE_CONFIG = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };
