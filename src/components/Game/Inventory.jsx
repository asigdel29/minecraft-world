// The hotbar works with number keys, clicks, drag and drop, and a touch selection.
import { useState } from "react";
import { blocks, categories, inventory } from "../../voxel/blocks.js";
import { learned, selectSlot, showScreen, touch, useGame } from "../../Experience/stores/gameStore";
import BlockIcon from "./BlockIcon";
import { Icon } from "./Icon";

/** The nine slots have identical order and selection inside and outside the pack. */
export function Hotbar({ editing = false }) {
  const bar = useGame((s) => s.bar);
  const slot = useGame((s) => s.slot);
  return (
    <div className="hotbar" role="group" aria-label="Hotbar">
      {bar.map((id, i) => (
        <button key={i} type="button" aria-pressed={slot === i} title={blocks[id].name}
          aria-label={`Slot ${i + 1}: ${blocks[id].name}`} onClick={() => selectSlot(i)}
          onDragOver={editing ? (event) => event.preventDefault() : undefined}
          onDrop={editing ? (event) => {
            event.preventDefault();
            selectSlot(i, Number(event.dataTransfer.getData("application/x-park-block")));
          } : undefined}>
          <BlockIcon id={id} />
          <span>{i + 1}</span>
        </button>
      ))}
      {!editing && touch && (
        <button aria-label="Inventory" onClick={() => { learned(3); showScreen("inventory"); }}>
          <Icon name="pack" />
        </button>
      )}
    </div>
  );
}

/** Filter the real block registry. Clicking a tile fills the selected slot without a drag. */
export function Inventory() {
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const slot = useGame((s) => s.slot);
  const selected = useGame((s) => s.bar[s.slot]);
  const matches = inventory.filter((b) =>
    (category === "All" || b.category === category) && b.name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <section className="pack">
      <header className="dialog-heading">
        <h2>Inventory</h2>
        <label className="search">
          <Icon name="search" />
          <input aria-label="Search blocks" placeholder="Search blocks" type="search" value={query}
            onChange={(event) => setQuery(event.target.value)} />
        </label>
        <button className="close-button" aria-label="Close inventory" onClick={() => showScreen("play")}>&times;</button>
      </header>
      <div className="tabs" role="group" aria-label="Block categories">
        {["All", ...categories].map((name) => (
          <button type="button" key={name} aria-pressed={category === name} onClick={() => setCategory(name)}>
            {name}
          </button>
        ))}
      </div>
      <div className="block-grid">
        {matches.length ? matches.map(({ id, name }) => (
          <button key={id} draggable title={name} aria-pressed={id === selected} aria-label={name}
            onClick={() => selectSlot(slot, id)} onDragStart={(event) => {
              event.dataTransfer.setData("application/x-park-block", String(id));
              event.dataTransfer.effectAllowed = "copy";
            }}>
            <BlockIcon id={id} />
            <span>{name}</span>
          </button>
        )) : <div className="no-match">No blocks match. <button onClick={() => { setQuery(""); setCategory("All"); }}>Show all</button></div>}
      </div>
      <p className="help" aria-live="polite">Slot {slot + 1}: {blocks[selected].name}. {touch ? "Tap a block to replace it." : "Click a block or drag it to a slot."}</p>
      <Hotbar editing />
    </section>
  );
}
