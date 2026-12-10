import { TitleScreen } from "./components/TitleScreen";

export default function Home() {
  const featuredToken = process.env.FEATURED_REPLAY_TOKEN ?? null;
  return <TitleScreen featuredToken={featuredToken} />;
}
