// Layered lettering and an original pixel comet form the title sticker.
/** The lettering stays live, so both rows use the same self-hosted face as the controls. */
export default function Wordmark() {
  return (
    <h1 className="wordmark" aria-label="anu's world">
      <svg viewBox="0 0 480 277" aria-hidden="true">
        <defs>
          <g id="letters" textAnchor="middle" letterSpacing="-3">
            <text x="226" y="119" fontSize="126">anu&apos;s</text>
            <text x="235" y="227" fontSize="145">world</text>
          </g>
          <linearGradient id="sherbet" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="15" y2="227">
            <stop offset="0" stopColor="#fffefb" />
            <stop offset=".42" stopColor="#fff5fe" />
            <stop offset=".421" stopColor="#ffe1eb" />
            <stop offset=".50" stopColor="#ffe1eb" />
            <stop offset=".501" stopColor="#fff586" />
            <stop offset=".87" stopColor="#ffdf44" />
            <stop offset=".871" stopColor="#ffb444" />
          </linearGradient>
          <path id="glint" d="M0-21Q3-3 21 0 3 3 0 21-3 3-21 0-3-3 0-21Z" />
          <path id="heart" d="M0 9h9V0h18v9h9V0h18v9h9v18h-9v9h-9v9h-9v9h-9v-9h-9v-9H9v-9H0Z" />
        </defs>
        <g transform="rotate(-6 236 137)" strokeLinejoin="round" paintOrder="stroke fill">
          <use href="#letters" y="10" stroke="#fffdf7" strokeWidth="36" />
          <use href="#letters" stroke="#fffdf7" strokeWidth="31" />
          <use href="#letters" y="13" stroke="var(--ink)" strokeWidth="22" />
          <use href="#letters" y="6" stroke="var(--ink)" strokeWidth="22" fill="#fa6099" />
          <use href="#letters" stroke="var(--ink)" strokeWidth="17" fill="url(#sherbet)" />
          <g transform="translate(371 56) rotate(16)">
            <use href="#heart" y="3" fill="#fff" stroke="#fff" strokeWidth="19" />
            <use href="#heart" y="4" fill="#b73c70" stroke="var(--ink)" strokeWidth="10" />
            <use href="#heart" fill="#ff5189" stroke="var(--ink)" strokeWidth="8" />
            <path fill="#ffb6cb" d="M9 9h17v8H9zM1 17h8v9H1z" />
            <path fill="#fff" d="M9 9h8v8H9z" />
          </g>
          <g stroke="var(--ink)" strokeWidth="7">
            <use href="#glint" x="54" y="68" fill="#fff46f" />
            <use href="#glint" transform="translate(87 29) scale(.55)" fill="white" />
            <use href="#glint" transform="translate(453 128) scale(.7)" fill="#b8ff80" />
            <use href="#glint" transform="translate(401 239) scale(.75)" fill="#fff" />
          </g>
        </g>
      </svg>
    </h1>
  );
}
