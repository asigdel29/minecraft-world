// Bind block signs to the existing portfolio pages without duplicating their content.
import CharacterCustomizer from "../CharacterCustomizer/CharacterCustomizer";
import { useModalStore } from "../../Experience/stores/modalStore";
import { releaseControls } from "../../Experience/stores/gameStore";

/** The visitor can edit an existing identity or enter instantly as a guest. */
export function customize() {
  const { openModal, closeModal } = useModalStore.getState();
  openModal("Your character", <CharacterCustomizer onDone={closeModal} />, "customizer");
  releaseControls();
}
