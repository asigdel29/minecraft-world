// Small, bold glyphs for the park controls. Each button supplies its own accessible name.
const lines = {
  sound: "M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14",
  muted: "M3 9h4l5-4v14l-5-4H3z M16 10l5 5m-5 0 5-5",
  link: "M10 13a4 4 0 0 0 6 0l4-4a4.25 4.25 0 0 0-6-6l-2 2 M14 11a4 4 0 0 0-6 0l-4 4a4.25 4.25 0 0 0 6 6l2-2",
  map: "M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2z M9 3v15 M15 6v15",
  gear: "M10 2h4l.6 2.7 2 .9 2.4-1.3 2.5 3.8-2 1.9v4l2 1.9-2.5 3.8-2.4-1.3-2 .9L14 22h-4l-.6-2.7-2-.9L5 19.7l-2.5-3.8 2-1.9v-4l-2-1.9L5 4.3l2.4 1.3 2-.9z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
  pencil: "M4 16L16 4q2-2 4 0t0 4L8 20l-5 1z M14 6l4 4",
  pack: "M4 20V10a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1 M9 4V2h6v2 M8 21v-7h8v7 M10 9h4",
  chat: "M4 4h16v13h-9l-6 4v-4H3V5z M8 10h.1 M12 10h.1 M16 10h.1",
  pause: "M8 5v14 M16 5v14",
  camera: "M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  wing: "M3 18c0-10 8-12 18-14l-3 6h-5l3 2-3 4H8l-3 4z",
  up: "M5 12l7-7 7 7 M12 5v14",
  down: "M5 12l7 7 7-7 M12 19V5",
  player: "M5 21v-4a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4 M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  search: "M15 15l6 6 M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0",
};

/** Keep sizes stable when text and game scale change. */
export function Icon({ name }) {
  return (
    <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
      strokeWidth={name === "pause" ? 5 : 2.4} strokeLinecap="round" strokeLinejoin="round">
      {name === "play" ? <path d="M5 3q0-2 2-1l15 9q1.5 1 0 2l-15 9q-2 1-2-1z" fill="currentColor" stroke="none" />
        : <path d={lines[name]} />}
    </svg>
  );
}
