import Head from 'next/head';
import LetterWeaveGame from '../components/letter-weave/LetterWeaveGame';

export default function WordloomPage() {
  return <>
    <Head>
      <title>Wordloom — Find the common thread</title>
      <meta name="description" content="Three original word-path puzzles. Follow the theme, connect the letters, and discover the Spangram." />
    </Head>
    <LetterWeaveGame />
  </>;
}
