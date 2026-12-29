import dynamic from "next/dynamic";
import Head from "next/head";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/router";
import WorkspaceBlock from "../components/nav/WorkspaceBlock";
const TownGame = dynamic(() => import("../components/board-game/TownGame"), { ssr: false });
const GameHub = dynamic(() => import("../components/board-game/GameHub"), { ssr: false });

// Local development harness only. Production returns 404; the real entry is
// ChatRoom / GuestChatRoom. No fake Firebase users and no production DB writes.
export default function GamePreview() {
  const [active,setActive]=useState(true),[account,setAccount]=useState("preview-local-one");
  const [frameWidth,setFrameWidth]=useState(null);
  const router=useRouter();
  if(router.query.hub==="1")return <><Head><title>EVONCHAT · 遊戲中心驗收</title></Head><div style={{height:"100dvh",display:"flex",flexDirection:"column",minWidth:0}}>
    {router.query.qa==="1"&&<button onClick={()=>setActive(value=>!value)} style={{minHeight:44,flexShrink:0}}>{active?'切到其他分頁':'返回遊戲分頁'}</button>}
    <div style={{display:active?'flex':'none',flex:1,minHeight:0,minWidth:0}}><GameHub active={active} user={{uid:"preview-hub"}} profile={{nickname:"你",avatarImage:"/evon-avatar.png"}}/></div>
  </div></>;
  if(router.query.embedded==="1")return <><Head><title>EVONCHAT · 小鎮遊戲手機預覽</title><meta name="robots" content="noindex,nofollow"/></Head><div style={{height:"100dvh",display:"flex",minWidth:0}}><TownGame user={{uid:"preview-mobile"}} profile={{nickname:"你",avatarImage:"/evon-avatar.png"}}/></div></>;
  return <><Head><title>EVONCHAT · 小鎮遊戲本機預覽</title><meta name="robots" content="noindex,nofollow"/></Head>
    <div style={{height:"100dvh",boxSizing:"border-box",display:"flex",flexDirection:"column",background:"#f3f1f8",padding:8,gap:8,minWidth:0}}>
      <nav style={{display:"flex",alignItems:"center",gap:12,padding:"6px 12px",fontFamily:"system-ui",fontSize:12,flexWrap:"wrap",color:"#596555"}}>
        <strong>EVONCHAT · 本機驗收</strong><Link href="/">返回 EVONCHAT</Link>
        <button onClick={()=>setActive(v=>!v)} style={{padding:"7px 10px"}}>{active?"切到其他分頁":"返回遊戲分頁"}</button>
        <button onClick={()=>setAccount(a=>a==="preview-local-one"?"preview-local-two":"preview-local-one")} style={{padding:"7px 10px"}}>切換測試帳號</button>
        <button onClick={()=>setFrameWidth(null)} style={{padding:"7px 10px"}}>桌面預覽</button>
        <button onClick={()=>setFrameWidth(390)} style={{padding:"7px 10px"}}>390px 手機預覽</button>
        <button onClick={()=>setFrameWidth(768)} style={{padding:"7px 10px"}}>768px 平板預覽</button>
      </nav>
      {frameWidth?<iframe title={`${frameWidth}px 遊戲預覽`} src="/game-preview?embedded=1" style={{width:frameWidth,maxWidth:"100%",flex:1,minHeight:0,margin:"0 auto",border:"1px solid #dce2d6",borderRadius:18}}/>:
      <WorkspaceBlock block="preview" active={active?"townGame":"other"} tabBar={null}>
        <div style={{display:active?"flex":"none",flex:1,minHeight:0,minWidth:0}}><TownGame user={{uid:account}} profile={{nickname:account==="preview-local-one"?"你":"另一個測試帳號",avatarImage:"/evon-avatar.png"}} active={active}/></div>
        {!active&&<div style={{padding:30,fontFamily:"system-ui"}}>其他分頁測試區。遊戲應停止電腦行動並釋放 3D 畫面。按「返回遊戲分頁」接續。</div>}
      </WorkspaceBlock>
      }
    </div>
  </>;
}
export function getServerSideProps() {
  return process.env.NODE_ENV === "development" ? {props:{}} : {notFound:true};
}
