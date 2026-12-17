// Chat and local slash commands share the same keyboard and touch entry point.
import { useEffect, useRef, useState } from "react";
import { useMultiplayerStore } from "../../Experience/stores/useMultiplayer";
import { useCharacterStore } from "../../Experience/stores/characterStore";
import { showScreen, useGame } from "../../Experience/stores/gameStore";
import { command } from "../../Experience/controls/navigation.js";

/** Show recent activity during play and the full bounded log while typing. */
export default function ChatOverlay() {
  const open = useGame((s) => s.screen === "chat");
  const messages = useMultiplayerStore((s) => s.activityLog);
  const [now, setNow] = useState(Date.now);
  const log = useRef();
  const visible = open ? messages : messages.filter((m) => now - m.ts < 8000).slice(-4);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
    if (open || !messages.length) return;
    const next = messages.find((m) => m.ts + 8000 > now);
    if (!next) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, next.ts + 8001 - Date.now()));
    return () => clearTimeout(timer);
  }, [messages, open, now]);

  const send = (event) => {
    event.preventDefault();
    const text = event.currentTarget.elements.message.value.trim();
    const room = useMultiplayerStore.getState();
    if (text.startsWith("/")) room.pushLog({ type: "system", text: command(text) });
    else if (text) room.sendChat(useCharacterStore.getState().username || "Guest", text);
    showScreen("play");
  };
  return (
    <aside className={`game-chat ${open ? "open" : ""}`}>
      <div ref={log} role="log" aria-label="Park chat">
        {visible.map((msg, i) => <p key={`${msg.ts}-${i}`} className={`line-${msg.type}`}>{msg.text}</p>)}
      </div>
      {open && <form onSubmit={send}>
        <input name="message" autoFocus maxLength={120} placeholder="Say hi or type /help" autoComplete="off" aria-label="Message" />
        <button type="submit">Send</button>
        <button type="button" aria-label="Close chat" onClick={() => showScreen("play")}>&times;</button>
      </form>}
    </aside>
  );
}
