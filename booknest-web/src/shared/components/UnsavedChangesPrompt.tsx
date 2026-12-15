import { useEffect, useRef } from 'react';
import { Button } from './Button';

interface Props { onStay: () => void; onLeave: () => void }

export function UnsavedChangesPrompt({ onStay, onLeave }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal?.();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);
  return <dialog ref={dialogRef} className="navigation-guard" aria-labelledby="navigation-guard-title"
    aria-describedby="navigation-guard-description" onCancel={event => { event.preventDefault(); onStay(); }}>
      <h2 id="navigation-guard-title">Несохранённые изменения</h2>
      <p id="navigation-guard-description">Если уйти со страницы, введённые данные будут потеряны.</p>
      <div className="form-actions">
        <Button type="button" onClick={onStay}>Продолжить редактирование</Button>
        <Button type="button" tone="quiet" onClick={onLeave}>Уйти без сохранения</Button>
      </div>
  </dialog>;
}
