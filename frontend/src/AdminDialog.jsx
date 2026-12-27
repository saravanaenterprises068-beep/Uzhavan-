import { useLayoutEffect, useRef, useId } from "react";

export default function AdminDialog({ title, id, onClose, onSubmit, submitLabel, busy, error, children }) {
  const ref = useRef(null);
  const heading = useId();
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelector("input:not([type=file],[type=hidden]), select, textarea")?.focus({preventScroll:true});
    return () => dialog.close();
  }, []);
  return <dialog className="admin-editor" ref={ref} aria-labelledby={heading}
    onCancel={event=>{event.preventDefault(); if (!busy) onClose();}}>
    <form id={id} onSubmit={onSubmit}>
      <div className="editor-title">
        <h2 id={heading}>{title}</h2>
        <button type="button" aria-label="Close form" disabled={busy} onClick={onClose}>×</button>
      </div>
      <fieldset className="editor-fields" disabled={busy}>{children}</fieldset>
      <div className="editor-actions">
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="button" className="button button-quiet" disabled={busy} onClick={onClose}>Cancel</button>
        <button type="submit" className="button button-primary" disabled={busy}>{busy ? "Saving…" : submitLabel}</button>
      </div>
    </form>
  </dialog>;
}
