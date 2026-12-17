// Share the current park link, including a local preview when one is in use.
import { notify } from "../../Experience/stores/gameStore";
import { Icon } from "../Game/Icon";

/** Use the platform sheet when available, otherwise copy the URL. */
export default function ShareButton() {
  const share = async () => {
    const url = location.origin + location.pathname;
    try {
      if (navigator.share) await navigator.share({ title: "anu's world", url });
      else {
        await navigator.clipboard.writeText(url);
        notify("Park link copied.");
      }
    } catch (error) {
      if (error.name !== "AbortError") notify("Copy the link from the address bar.");
    }
  };
  return <button className="circle" onClick={share} aria-label="Share this world"><Icon name="link" /></button>;
}
