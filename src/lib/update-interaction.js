import { useLayoutEffect } from 'react';

const activeInteractions = new Set();
let queued = false;

function sendInteractionState() {
  if (queued) return;
  queued = true;
  queueMicrotask(() => {
    queued = false;
    const busy = activeInteractions.size > 0;
    window.carrot?.setUpdateInteractionBusy?.('renderer-interactions', busy)?.catch(error => {
      console.warn('Could not report launcher interaction state', error);
    });
  });
}

export function useUpdateInteraction(active) {
  useLayoutEffect(() => {
    if (!active) return;
    const interaction = Symbol();
    activeInteractions.add(interaction);
    sendInteractionState();
    return () => {
      activeInteractions.delete(interaction);
      sendInteractionState();
    };
  }, [active]);
}
