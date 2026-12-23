import {
  useGuideLines,
  lineTypeToGuideLines,
  guideLinesToLineType
} from '../src/composables/useGuideLines'

describe('useGuideLines', () => {
  it('initializes from initial lines', () => {
    const { guideLines } = useGuideLines(undefined, { h: [10, 20], v: [30] })
    const lines = guideLines()
    expect(lines.filter((l) => l.orientation === 'h').map((l) => l.position)).toEqual([10, 20])
    expect(lines.filter((l) => l.orientation === 'v').map((l) => l.position)).toEqual([30])
    expect(lines.every((l) => l.visible === true && l.locked === false)).toBe(true)
  })

  it('adds, updates and removes lines and notifies callbacks', () => {
    const onLineCreate = vi.fn()
    const onLineMove = vi.fn()
    const onLineDelete = vi.fn()
    const onGuideLineChange = vi.fn()
    const handleLine = vi.fn()

    const { guideLines, addLine, updateLine, removeLine } = useGuideLines(
      undefined,
      { h: [], v: [] },
      onGuideLineChange,
      handleLine,
      { onLineCreate, onLineMove, onLineDelete }
    )

    const newLine = addLine({ orientation: 'h', position: 100, visible: true, locked: false })
    expect(newLine.id).toBeTruthy()
    expect(guideLines()).toHaveLength(1)
    expect(onLineCreate).toHaveBeenCalledWith(newLine)
    expect(onGuideLineChange).toHaveBeenCalledTimes(1)
    expect(handleLine).toHaveBeenLastCalledWith({ h: [100], v: [] })

    updateLine(newLine.id, 250)
    expect(guideLines()[0].position).toBe(250)
    expect(onLineMove).toHaveBeenCalledWith(newLine, 100, 250)
    expect(handleLine).toHaveBeenLastCalledWith({ h: [250], v: [] })

    removeLine(newLine.id)
    expect(guideLines()).toHaveLength(0)
    expect(onLineDelete).toHaveBeenCalledWith(expect.objectContaining({ id: newLine.id }))
  })

  it('does not mutate internal state when externally controlled', () => {
    const external = [{ id: 'ext-1', orientation: 'v' as const, position: 50 }]
    const { guideLines, addLine, removeLine } = useGuideLines(external)

    addLine({ orientation: 'h', position: 10, visible: true, locked: false })
    expect(guideLines()).toBe(external)
    expect(guideLines()).toHaveLength(1)

    removeLine('ext-1')
    expect(guideLines()).toBe(external)
  })

  it('converts between LineType and GuideLine[]', () => {
    const guideLines = lineTypeToGuideLines({ h: [1, 2], v: [3] })
    expect(guideLines.map((l) => [l.orientation, l.position])).toEqual([
      ['h', 1],
      ['h', 2],
      ['v', 3]
    ])
    expect(guideLinesToLineType(guideLines)).toEqual({ h: [1, 2], v: [3] })
  })
})
