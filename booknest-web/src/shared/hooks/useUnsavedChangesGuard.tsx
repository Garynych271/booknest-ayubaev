import { useRef } from 'react';
import { useBeforeUnload, useBlocker } from 'react-router-dom';
import { UnsavedChangesPrompt } from '../components/UnsavedChangesPrompt';

export function useUnsavedChangesGuard(isDirty: boolean) {
  const allowRef = useRef(false);
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    isDirty && !allowRef.current && currentLocation.pathname !== nextLocation.pathname);
  useBeforeUnload(event => {
    if (!isDirty || allowRef.current) return;
    event.preventDefault();
  });
  return {
    allowNavigation: () => { allowRef.current = true; },
    prompt: blocker.state === 'blocked' ? <UnsavedChangesPrompt onStay={() => blocker.reset()} onLeave={() => blocker.proceed()} /> : null,
  };
}
