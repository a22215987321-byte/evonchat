import { useEffect, useRef, useState } from "react";
import { Volume2, Copy, Check, Bookmark, RotateCcw, LoaderCircle } from "lucide-react";
import { toast } from "../lib/toast";
import styles from "./AiAnswerActions.module.css";

export default function AiAnswerActions({ answer, contentRef, onSave, onRegenerate, busy, canRegenerate }) {
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const savePending = useRef(false);
  const mounted = useRef(true);
  const copyTimer = useRef(null);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; clearTimeout(copyTimer.current); };
  }, []);
  const text = () => contentRef.current?.querySelector(".ai-md")?.innerText || answer;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text());
      if (!mounted.current) return;
      setCopied(true);
      clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 1800);
      toast("已複製文字", "success");
    } catch { toast("無法使用剪貼簿，請長按回答選取文字後複製"); }
  };
  const save = async () => {
    if (savePending.current || saved || busy) return;
    savePending.current = true;
    setSaving(true);
    try {
      const result = await onSave(text());
      if (!mounted.current) return;
      setSaved(true);
      toast(result?.alreadySaved ? "這則回答已在自己（筆記）及收藏" : "已儲存至自己（筆記）及收藏", "success");
    } catch (error) {
      if (mounted.current) toast(error?.code ? "收藏失敗，請確認網路與登入狀態後重試" : error.message || "收藏失敗，請重試");
    } finally {
      savePending.current = false;
      if (mounted.current) setSaving(false);
    }
  };
  return <div className={styles.actions} role="group" aria-label="最新回答功能">
    <button type="button" aria-label="聲音（尚未開放）" title="聲音（尚未開放）" disabled><Volume2 /></button>
    <button type="button" aria-label={copied ? "已複製文字" : "複製文字"} title={copied ? "已複製" : "複製文字"} onClick={copy}>{copied ? <Check /> : <Copy />}</button>
    <button type="button" aria-label={saving ? "收藏中" : saved ? "已收藏" : "收藏"} title={saved ? "已儲存至自己（筆記）及收藏" : "收藏"}
      aria-pressed={saved} aria-busy={saving || undefined} disabled={saving || saved || busy} onClick={save}>
      {saving ? <LoaderCircle className={styles.spinning} /> : <Bookmark fill={saved ? "currentColor" : "none"} />}
    </button>
    <button type="button" aria-label="重新回答" title="重新回答" disabled={busy || saving || !canRegenerate} onClick={onRegenerate}>
      <RotateCcw className={busy ? styles.spinning : undefined} />
    </button>
  </div>;
}
