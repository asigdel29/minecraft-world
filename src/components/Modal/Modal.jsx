// Native modal focus containment for character and gallery pages.
import { useEffect, useRef } from "react";
import { useModalStore } from "../../Experience/stores/modalStore";

/** Put Escape, outside click and the close control on the same path. */
export default function Modal() {
  const { isModalOpen, modalTitle, modalContent, closeModal } = useModalStore();
  const dialog = useRef();
  useEffect(() => {
    const node = dialog.current;
    if (isModalOpen) node.showModal();
    return () => node.close();
  }, [isModalOpen]);
  return (
    <dialog ref={dialog} className="game-dialog content-dialog" aria-labelledby="content-title"
      onCancel={closeModal} onClick={(event) => { if (event.target === dialog.current) closeModal(); }}>
      {isModalOpen && <article>
        <header className="dialog-heading">
          <h1 id="content-title">{modalTitle}</h1>
          <button type="button" className="close-button" aria-label="Close" onClick={closeModal}>&times;</button>
        </header>
        <div className="dialog-body">{modalContent}</div>
      </article>}
    </dialog>
  );
}
