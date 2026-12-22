import { describe, expect, it } from 'vitest'
import { REVEAL_OPTIONS, watchReveal, type RevealObserverFactory } from './reveal.ts'

type Callback = ConstructorParameters<RevealObserverFactory>[0]

class FakeObserver {
  static instances: FakeObserver[] = []
  observed: Element[] = []
  disconnected = 0
  readonly callback: Callback
  readonly options: IntersectionObserverInit | undefined

  constructor(callback: Callback, options?: IntersectionObserverInit) {
    this.callback = callback
    this.options = options
    FakeObserver.instances.push(this)
  }

  observe(node: Element): void {
    this.observed.push(node)
  }

  disconnect(): void {
    this.disconnected += 1
  }

  emit(...flags: boolean[]): void {
    this.callback(flags.map((isIntersecting) => ({ isIntersecting })))
  }
}

function element(): HTMLElement {
  return { dataset: {} } as unknown as HTMLElement
}

function latest(): FakeObserver {
  const observer = FakeObserver.instances[FakeObserver.instances.length - 1]
  if (!observer) throw new Error('no observer was created')
  return observer
}

describe('watchReveal', () => {
  it('shows the element at once when the browser cannot observe intersections', () => {
    const node = element()
    const stop = watchReveal(node, undefined)
    expect(node.dataset.visible).toBe('true')
    expect(stop()).toBeUndefined()
  })

  it('waits for the element to enter the viewport', () => {
    const node = element()
    watchReveal(node, FakeObserver)
    expect(latest().observed).toEqual([node])
    expect(node.dataset.visible).toBeUndefined()
    latest().emit(false, false)
    expect(node.dataset.visible).toBeUndefined()
    expect(latest().disconnected).toBe(0)
  })

  it('shows the element once and stops observing it', () => {
    const node = element()
    watchReveal(node, FakeObserver)
    latest().emit(false, true)
    expect(node.dataset.visible).toBe('true')
    expect(latest().disconnected).toBe(1)
  })

  it('disconnects the observer when the caller stops', () => {
    const node = element()
    const stop = watchReveal(node, FakeObserver)
    stop()
    expect(latest().disconnected).toBe(1)
    expect(node.dataset.visible).toBeUndefined()
  })

  it('observes with the shared options unless others are given', () => {
    watchReveal(element(), FakeObserver)
    expect(latest().options).toEqual(REVEAL_OPTIONS)
    watchReveal(element(), FakeObserver, { threshold: 0.5 })
    expect(latest().options).toEqual({ threshold: 0.5 })
  })
})
