export interface RevealObserver {
  observe(node: Element): void
  disconnect(): void
}

export type RevealObserverFactory = new (
  callback: (entries: ReadonlyArray<{ readonly isIntersecting: boolean }>) => void,
  options?: IntersectionObserverInit,
) => RevealObserver

export const REVEAL_OPTIONS: IntersectionObserverInit = { threshold: 0.18, rootMargin: '0px 0px -6% 0px' }

export function watchReveal(
  node: HTMLElement,
  factory: RevealObserverFactory | undefined,
  options: IntersectionObserverInit = REVEAL_OPTIONS,
): () => void {
  if (!factory) {
    node.dataset.visible = 'true'
    return () => undefined
  }
  const observer = new factory((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      node.dataset.visible = 'true'
      observer.disconnect()
    }
  }, options)
  observer.observe(node)
  return () => observer.disconnect()
}
