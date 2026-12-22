/**
 * Runs {@code ask} every {@code everyMs}, one at a time: the next run waits for the last to finish, so a slow connection never piles
 * up questions. While the page is in the background it asks six times less often, and at once when the person comes back.
 */
export function pollWhileWatching(ask: () => Promise<void>, everyMs: number): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  let running = false;
  const later = () => { timer = setTimeout(run, document.hidden ? everyMs * 6 : everyMs); };
  const run = async () => {
    if (running) return;
    running = true;
    try {
      await ask();
    } catch {
      // the next run asks again
    } finally {
      running = false;
      if (!stopped) later();
    }
  };
  const back = () => {
    if (document.hidden || stopped || running) return;
    clearTimeout(timer);
    void run();
  };
  later();
  document.addEventListener('visibilitychange', back);
  return () => {
    stopped = true;
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', back);
  };
}
