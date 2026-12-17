// React manages roster membership only. Each avatar reads its own mutable timeline.
import { useMultiplayerStore } from "./stores/useMultiplayer";
import RemotePlayer from "./RemotePlayer";

/** A live slot corresponds to one visitor, independent of the chosen name. */
export default function RemotePlayers({ game }) {
  const players = useMultiplayerStore((s) => s.players);
  return players.map((peer) => <RemotePlayer key={peer.slot} game={game} peer={peer} />);
}
