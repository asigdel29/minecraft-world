// Bind block signs to the existing portfolio pages without duplicating their content.
import About from "../About/About";
import UserManual from "../UserManual/UserManual";
import Project from "../Project/Project";
import Bookshelf from "../Bookshelf/Bookshelf";
import RandomLinks from "../RandomLinks/RandomLinks";
import Terminal from "../Terminal/Terminal";
import CharacterCustomizer from "../CharacterCustomizer/CharacterCustomizer";
import { useModalStore } from "../../Experience/stores/modalStore";
import { useParkNav } from "../../Experience/park/parkStore";
import { releaseControls } from "../../Experience/stores/gameStore";

const pages = {
  about: About, manual: UserManual, links: RandomLinks, books: Bookshelf,
  project: Project, terminal: Terminal,
};

/** Open only an explicit use action, never a walk past a print. */
export function openPrint(panel) {
  if (panel.attraction) {
    useParkNav.getState().enter(panel.id);
  } else {
    const Page = pages[panel.modal];
    useModalStore.getState().openModal(panel.title, <Page projectID={panel.projectId} />, panel.modal);
  }
  releaseControls();
}

/** The visitor can edit an existing identity or enter instantly as a guest. */
export function customize() {
  const { openModal, closeModal } = useModalStore.getState();
  openModal("Your character", <CharacterCustomizer onDone={closeModal} />, "customizer");
  releaseControls();
}
