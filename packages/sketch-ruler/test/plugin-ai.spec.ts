import { TestBed } from '@angular/core/testing'
import type { GuideLine } from '@sketch-ruler/core'
import { SketchRuleComponent } from '../src/components/sketch-rule/sketch-rule.component'
import { createCoreToolsPlugin, defineTool } from '../src/plugins'
import { installCanvasMock, renderComponent } from './test-utils'

describe('SketchRuleComponent AI plugin bridge', () => {
  beforeEach(() => {
    installCanvasMock()
    TestBed.configureTestingModule({ imports: [SketchRuleComponent] })
  })

  it('exposes plugin tools and invokes them through component instance', async () => {
    const plugins = [
      createCoreToolsPlugin(),
      {
        name: 'custom',
        description: 'Custom tool plugin',
        tools: [
          defineTool<{ text: string }>({
            name: 'echo',
            description: 'Echo text with current scale',
            parameters: {
              type: 'object',
              properties: { text: { type: 'string' } },
              required: ['text']
            },
            handler: (args, ctx) => ({
              text: args.text,
              scale: ctx.api.getState().scale
            })
          })
        ]
      }
    ]

    const fixture = renderComponent(SketchRuleComponent, {
      autoCenter: false,
      initialOffset: { x: 0, y: 0 },
      width: 800,
      height: 600,
      canvasWidth: 1000,
      canvasHeight: 1000,
      thick: 20,
      plugins
    })
    const comp = fixture.componentInstance

    const toolNames = comp.getAITools().map((tool) => tool.name)
    expect(toolNames).toContain('ruler.get_state')
    expect(toolNames).toContain('custom.echo')

    const added = await comp.invokeTool('ruler.add_guide_line', {
      orientation: 'v',
      position: 150
    })
    expect(added.ok).toBe(true)
    const addedLine = added.ok ? (added.data as GuideLine) : null
    expect(addedLine).toMatchObject({ orientation: 'v', position: 150 })
    fixture.detectChanges()
    expect(comp.guideLines()).toHaveLength(1)

    const moved = await comp.invokeTool('ruler.update_guide_line', {
      id: addedLine!.id,
      position: 250
    })
    expect(moved).toMatchObject({ ok: true, data: { id: addedLine!.id, position: 250 } })
    fixture.detectChanges()

    const state = await comp.invokeTool('ruler.get_state', {})
    expect(state.ok).toBe(true)
    if (state.ok) {
      const snapshot = state.data as { lines: GuideLine[] }
      expect(snapshot.lines).toHaveLength(1)
      expect(snapshot.lines[0].position).toBe(250)
    }

    const echoed = await comp.invokeTool('custom.echo', { text: 'hi' })
    expect(echoed).toMatchObject({ ok: true, data: { text: 'hi' } })

    const context = comp.getAIContext()
    expect(context.tools.length).toBeGreaterThanOrEqual(9)
    expect(context.state?.lines).toHaveLength(1)

    const manifests = comp.getPluginManifests()
    expect(manifests.map((manifest) => manifest.name)).toEqual(['custom', 'ruler'])

    const removed = await comp.invokeTool('ruler.remove_guide_line', { id: addedLine!.id })
    expect(removed.ok).toBe(true)
    fixture.detectChanges()
    expect(comp.guideLines()).toHaveLength(0)

    fixture.destroy()
  })
})
