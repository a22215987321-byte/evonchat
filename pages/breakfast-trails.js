import Head from 'next/head';
import BreakfastTrailsGame from '../components/board-game/BreakfastTrailsGame';

export default function BreakfastTrailsPage() {
  return <><Head><title>Breakfast Trails — 日常英文連字遊戲</title><meta name="description" content="Explore five everyday themes with Chinese clues and English pronunciation. Connect letters up, down, left and right." /></Head><BreakfastTrailsGame /></>;
}
