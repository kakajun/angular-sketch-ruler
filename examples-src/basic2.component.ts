import { Component, signal, viewChild } from '@angular/core'
import {
  SketchRuleComponent,
  type LineType,
  type PaletteType,
  type ShadowType,
  type ZoomChangeDetail
} from 'angular-sketch-ruler'

@Component({
  selector: 'demo-basic2',
  standalone: true,
  imports: [SketchRuleComponent],
  template: `
    <div class="wrapper whitewrapper" [style.width.px]="width" [style.height.px]="height">
      <sketch-rule
        #ruler
        [thick]="thick"
        [width]="width"
        [height]="height"
        [canvasWidth]="canvasWidth"
        [canvasHeight]="canvasHeight"
        [showRuler]="true"
        [palette]="palette"
        [isShowReferLine]="true"
        [autoCenter]="false"
        [initialOffset]="initialOffset"
        [shadow]="shadow"
        [lines]="lines"
        (zoomChange)="onZoomChange($event)"
        (linesChange)="onLinesChange($event)"
        (cornerClick)="onCornerClick($event)"
      >
        <div data-type="page" [style.width.px]="canvasWidth" [style.height.px]="canvasHeight">
          <img class="img-style" src="assets/bg.png" alt="" />
          <div
            style="position: absolute; top: 10px; left: 10px; background: rgba(0, 0, 0, 0.75); color: #fff; padding: 8px 12px; border-radius: 4px; font-size: 12px; line-height: 1.6; z-index: 9999; pointer-events: none; font-family: monospace"
          >
            <div>scale: {{ scaleStr() }}</div>
            <div>offset: {{ offsetStr() }}</div>
            <div>lines: {{ lineCount() }}</div>
            <div>showRuler: {{ showRuler() }}</div>
          </div>
        </div>
        <div slot="toolbar" class="btns">
          <button type="button" (click)="$event.stopPropagation(); reset()">还原</button>
          <button type="button" (click)="$event.stopPropagation(); zoomIn()">放大</button>
          <button type="button" (click)="$event.stopPropagation(); zoomOut()">缩小</button>
        </div>
      </sketch-rule>
    </div>
  `
})
export class Basic2Component {
  readonly thick = 20
  readonly width = 1470
  readonly height = 700
  readonly canvasWidth = 1000
  readonly canvasHeight = 500
  readonly palette: PaletteType = { bgColor: 'transparent' }
  readonly initialOffset = { x: 100, y: 50 }
  readonly shadow: ShadowType = { x: 0, y: 0, width: 300, height: 300 }
  readonly lines: LineType = { h: [0, 250], v: [0, 500] }

  readonly scaleStr = signal('1.00')
  readonly offsetStr = signal('(100, 50)')
  readonly lineCount = signal(4)
  readonly showRuler = signal(true)

  private readonly ruler = viewChild<SketchRuleComponent>('ruler')

  onZoomChange(detail: ZoomChangeDetail): void {
    this.scaleStr.set(detail.scale.toFixed(2))
    this.offsetStr.set(`(${detail.x.toFixed(0)}, ${detail.y.toFixed(0)})`)
  }

  onLinesChange(lines: LineType): void {
    this.lineCount.set(lines.h.length + lines.v.length)
  }

  onCornerClick(show: boolean): void {
    this.showRuler.set(show)
  }

  reset(): void {
    this.ruler()?.reset()
  }

  zoomIn(): void {
    void this.ruler()?.zoomIn()
  }

  zoomOut(): void {
    void this.ruler()?.zoomOut()
  }
}
