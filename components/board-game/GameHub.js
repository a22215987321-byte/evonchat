import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Gamepad2 } from "lucide-react";
import styles from "./GameHub.module.css";

const ScrewGame = dynamic(() => import("./ScrewGame"), { ssr: false });
const Wordloom = dynamic(() => import("../letter-weave/LetterWeaveGame"), { ssr: false });
const BreakfastTrails = dynamic(() => import("./BreakfastTrailsGame"), { ssr: false });
const FloatingArena = dynamic(() => import("./FloatingArenaGame"), { ssr: false });

const games = [
  { id: "arena", name: "浮空棋盤", label: "開始遊玩浮空棋盤", cover: "/games/floating-arena-v1/cover.jpg" },
  { id: "wordloom", name: "Wordloom", label: "Play Wordloom", cover: "/games/catalog/wordloom.svg" },
  { id: "breakfast", name: "Breakfast Trails", label: "Play Breakfast Trails", cover: "/games/catalog/breakfast-trails.svg" },
  { id: "screw", name: "擰螺絲配對", label: "開始遊玩擰螺絲配對", cover: "/games/catalog/screw-match.svg" },
];

export default function GameHub({ user, active = true, onClose }) {
  const [selected, setSelected] = useState(null);
  const lastPlayed = useRef(null);
  const grid = useRef(null);

  useEffect(() => {
    if (!selected && lastPlayed.current) {
      grid.current?.querySelector(`[data-game-id="${lastPlayed.current}"]`)?.focus();
    }
  }, [selected]);

  function openGame(id) {
    lastPlayed.current = id;
    setSelected(id);
  }
  const backToGames = () => setSelected(null);
  if (selected === "arena") return <FloatingArena active={active} onClose={backToGames} />;
  if (selected === "screw") return <ScrewGame user={user} active={active} onClose={backToGames} />;
  if (selected === "wordloom") return <Wordloom active={active} onClose={backToGames} />;
  if (selected === "breakfast") return <BreakfastTrails active={active} onClose={backToGames} />;

  return <section className={styles.hub} aria-label="EVONCHAT 遊戲" data-workspace-gesture-lock="true" data-disable-drawer-swipe="true">
    <header className={styles.header}>
      {onClose && <button type="button" onClick={onClose} aria-label="返回聊天"><ArrowLeft size={20} /></button>}
      <Gamepad2 size={22} aria-hidden="true" />
      <h1>遊戲</h1>
    </header>
    <div className={styles.content}>
      <div ref={grid} className={styles.grid} data-game-catalog="tiles">
        {games.map(game =>
          <button key={game.id} type="button" className={styles.tile} data-game-id={game.id}
            aria-label={game.label} onClick={() => openGame(game.id)}>
            <span className={styles.name}>{game.name}</span>
            <img className={styles.cover} src={game.cover} alt="" draggable={false} />
          </button>
        )}
      </div>
    </div>
  </section>;
}
