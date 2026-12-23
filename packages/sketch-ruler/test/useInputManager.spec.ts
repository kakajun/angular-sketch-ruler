import { TransformEngine } from '@sketch-ruler/core'
import { useInputManager } from '../src/composables/useInputManager'

describe('useInputManager', () => {
  it('binds InputManager outside injection context and exposes cursor class', () => {
    const engine = new TransformEngine({ scale: 1, x: 0, y: 0 })
    const parent = document.createElement('div')
    const container = document.createElement('div')
    parent.appendChild(container)
    document.body.appendChild(parent)

    const { inputManager, getCursorClass } = useInputManager(engine, container, {
      zoomStep: 0.25,
      zoomMode: 'pointer',
      viewportSize: { width: 800, height: 600 },
      contentSize: { width: 1000, height: 800 }
    })

    const im = inputManager()
    expect(im).toBeTruthy()
    expect(typeof getCursorClass()).toBe('string')

    im?.setZoomMode('content-center')
    im?.destroy()
    engine.destroy()
    parent.remove()
  })

  it('accepts ElementRef-like objects', () => {
    const engine = new TransformEngine({ scale: 1, x: 0, y: 0 })
    const parent = document.createElement('div')
    const container = document.createElement('div')
    parent.appendChild(container)
    document.body.appendChild(parent)

    const { inputManager } = useInputManager(
      engine,
      { nativeElement: container },
      { selfHandle: false }
    )
    expect(inputManager()).toBeTruthy()
    inputManager()?.destroy()
    engine.destroy()
    parent.remove()
  })

  it('does not bind when selfHandle is passed as true via options', () => {
    const engine = new TransformEngine({ scale: 1, x: 0, y: 0 })
    const parent = document.createElement('div')
    const container = document.createElement('div')
    parent.appendChild(container)
    document.body.appendChild(parent)

    const { inputManager } = useInputManager(engine, container, { selfHandle: true })
    expect(inputManager()?.getCursorClass()).toBeTruthy()
    inputManager()?.destroy()
    engine.destroy()
    parent.remove()
  })
})
