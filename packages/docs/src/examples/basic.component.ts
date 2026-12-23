import { Component, viewChild } from '@angular/core'
import {
  SketchRuleComponent,
  type LineType,
  type PaletteType,
  type ShadowType
} from 'angular-sketch-ruler'

@Component({
  selector: 'demo-basic',
  standalone: true,
  imports: [SketchRuleComponent],
  template: `
    <div class="wrapper whitewrapper" [style.width.px]="width" [style.height.px]="height">
      <sketch-rule
        #ruler
        [thick]="20"
        [width]="width"
        [height]="height"
        [canvasWidth]="canvasWidth"
        [canvasHeight]="canvasHeight"
        [palette]="palette"
        [shadow]="shadow"
        [lines]="lines"
        [isShowReferLine]="true"
        [autoCenter]="false"
        [initialOffset]="initialOffset"
      >
        <div
          data-type="page"
          class="page-content"
          [style.width.px]="canvasWidth"
          [style.height.px]="canvasHeight"
        >
          <img class="img-style" src="assets/bg.png" alt="" />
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
export class BasicComponent {
  readonly width = 1470
  readonly height = 700
  readonly canvasWidth = 1000
  readonly canvasHeight = 500
  readonly initialOffset = { x: 100, y: 50 }
  readonly palette: PaletteType = { bgColor: 'transparent' }
  readonly shadow: ShadowType = { x: 0, y: 0, width: 300, height: 300 }
  readonly lines: LineType = { h: [0, 250], v: [0, 500] }

  private readonly rulerRef = viewChild<SketchRuleComponent>('ruler')

  reset(): void {
    this.rulerRef()?.reset()
  }

  zoomIn(): void {
    void this.rulerRef()?.zoomIn()
  }

  zoomOut(): void {
    void this.rulerRef()?.zoomOut()
  }
}
