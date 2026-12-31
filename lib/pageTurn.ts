/**
 * One page fades into the next (@view-transition in globals.css). The browser gives that up now and then, when somebody presses twice or
 * leaves the tab, and says so with a promise nobody waits for. That is no fault worth reporting. It counts for every page, so it is
 * called once for the whole visit, from instrumentation-client.ts.
 */
export function quietPageTurns(target: EventTarget) {
  for (const on of ['pageswap', 'pagereveal']) target.addEventListener(on, (e) => {
    const t = (e as Event & { viewTransition?: { ready: Promise<unknown>; finished: Promise<unknown>; updateCallbackDone?: Promise<unknown> } | null }).viewTransition;
    t?.ready.catch(() => {}); t?.finished.catch(() => {}); t?.updateCallbackDone?.catch(() => {});
  });
}
