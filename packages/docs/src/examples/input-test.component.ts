import { Component, signal } from '@angular/core'
import { SketchRuleComponent, type LineType } from 'angular-sketch-ruler'

@Component({
  selector: 'demo-input-test',
  standalone: true,
  imports: [SketchRuleComponent],
  template: `
    <div class="demo">
      <div
        class="wrapper"
        [class.whitewrapper]="!isBlack()"
        [class.blackwrapper]="isBlack()"
        [style.width.px]="rectWidth"
        [style.height.px]="rectHeight"
      >
        <sketch-rule
          [scale]="scale"
          [thick]="thick"
          [width]="rectWidth"
          [height]="rectHeight"
          [canvasWidth]="canvasWidth"
          [canvasHeight]="canvasHeight"
          [lines]="lines"
        >
          <div
            data-type="page"
            class="input-test-page"
            [style.width.px]="canvasWidth"
            [style.height.px]="canvasHeight"
          >
            <input
              class="input-test-input"
              placeholder="Basic usage"
              style="margin-bottom: 20px; font-size: 28px; height: auto"
            />
            <textarea class="input-test-textarea" rows="4" style="font-size: 28px"></textarea>
          </div>
        </sketch-rule>
      </div>
    </div>
  `,
  styles: `
    .input-test-page {
      padding: 16px 24px;
    }

    .input-test-input,
    .input-test-textarea {
      display: block;
      width: 100%;
      padding: 4px 11px;
      border: 1px solid #d9d9d9;
      border-radius: 6px;
      background: #ffffff;
      color: rgba(0, 0, 0, 0.88);
      font-family: inherit;
      line-height: 1.5715;
      box-sizing: border-box;
      outline: none;
    }

    .input-test-input:focus,
    .input-test-textarea:focus {
      border-color: #4096ff;
      box-shadow: 0 0 0 2px rgba(5, 145, 255, 0.1);
    }

    .input-test-textarea {
      resize: vertical;
    }
  `
})
export class InputTestComponent {
  readonly rectWidth = 1470
  readonly rectHeight = 800
  readonly canvasWidth = 1920
  readonly canvasHeight = 1080
  readonly scale = 1
  readonly isBlack = signal(false)
  readonly thick = 20
  readonly lines: LineType = { h: [0, 250], v: [0, 500] }
}
