import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, ChevronDown, Map as MapIcon } from "lucide-react";
import MonopolyMaps from "./MonopolyMaps";
import StockCardLibrary from "./StockCardLibrary";
import styles from "./StockTableRoom.module.css";

const maps = [
  { id: "engraved", name: "舊港" },
  { id: "atlas", name: "金融城" },
];

export default function StockTableRoom({ active = true, onClose }) {
  const [screen, setScreen] = useState("lobby");
  const [selected, setSelected] = useState("engraved");
  const [opened, setOpened] = useState([]);
  const selector = useRef(null);
  const restoreFocus = useRef(false);
  const libraryButton = useRef(null);
  const battleButton = useRef(null);
  const returnTo = useRef(null);

  function enterBattle() {
    if (!opened.length) setOpened(["engraved"]);
    setScreen("battle");
  }

  function backToLobby() {
    returnTo.current = screen;
    setScreen("lobby");
  }

  useEffect(() => {
    if (screen === "lobby" && returnTo.current) {
      const opener = returnTo.current === "library" ? libraryButton : battleButton;
      opener.current?.focus();
      returnTo.current = null;
    } else if (screen === "battle") {
      selector.current?.focus({ preventScroll: true });
    }
  }, [screen]);

  function switchMap(event) {
    const id = event.target.value;
    if (!opened.includes(id)) setOpened(previous => [...previous, id]);
    restoreFocus.current = true;
    setSelected(id);
  }
  useEffect(() => {
    if (restoreFocus.current) {
      selector.current?.focus();
      restoreFocus.current = false;
    }
  }, [selected]);

  return <div className={styles.room} data-stock-table-room="true" data-stock-screen={screen}>
    {screen === "lobby" && <section className={styles.lobby} data-stock-lobby="true" aria-label="玩家大廳">
      {onClose && <button type="button" className={styles.back} onClick={onClose} aria-label="返回功能選單"><ArrowLeft size={20} /></button>}
      <div className={styles.lobbyInner}>
        <header className={styles.masthead}><h1>麻雀股票</h1></header>
        <div className={styles.entrances}>
          <button type="button" ref={libraryButton} className={styles.entrance} onClick={() => setScreen("library")}>
            <span className={styles.archiveArt} aria-hidden="true">
              <img className={styles.rearCard} src="/games/capital-tycoon/cards/black-jellyfish.png" alt="" draggable={false} />
              <img className={styles.frontCard} src="/games/capital-tycoon/cards/green-swan.png" alt="" draggable={false} />
            </span>
            <span className={styles.caption}>卡片庫<ArrowUpRight size={21} aria-hidden="true" /></span>
          </button>
          <button type="button" ref={battleButton} className={styles.entrance} onClick={enterBattle}>
            <span className={styles.battleArt} aria-hidden="true"><img src="/games/capital-tycoon/table-map-engraved.svg" alt="" draggable={false} /></span>
            <span className={styles.caption}>開始戰鬥<ArrowUpRight size={21} aria-hidden="true" /></span>
          </button>
        </div>
      </div>
    </section>}
    {screen === "library" && active && <StockCardLibrary onBack={backToLobby} />}
    {opened.map(id => {
      const visible = screen === "battle" && id === selected;
      return <div className={styles.panel} key={id} hidden={!visible} data-stock-map-panel={id}>
        <MonopolyMaps variant={id} title="麻雀股票" active={active && visible} onClose={backToLobby} backLabel="返回玩家大廳"
          toolbar={visible && <label className={styles.selector}>
            <MapIcon size={15} aria-hidden="true" />
            <select ref={selector} value={selected} aria-label="選擇地圖" onChange={switchMap}>
              {maps.map(map => <option key={map.id} value={map.id}>{map.name}</option>)}
            </select>
            <ChevronDown size={13} aria-hidden="true" />
          </label>} />
      </div>;
    })}
  </div>;
}
