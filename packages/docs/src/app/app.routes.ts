import { Routes } from '@angular/router'
import { BasicComponent } from '../examples/basic.component'
import { Basic2Component } from '../examples/basic2.component'
import { ComprehensiveComponent } from '../examples/comprehensive.component'
import { SelfHandleComponent } from '../examples/self-handle.component'
import { MovebleComponent } from '../examples/moveble.component'
import { SelectoComponent } from '../examples/selecto.component'
import { InputTestComponent } from '../examples/input-test.component'
import { BigscreenComponent } from '../examples/bigscreen.component'
import { EightKComponent } from '../examples/eight-k.component'
import { EightKSketchRulerComponent } from '../examples/eight-k-sketch-ruler.component'
import { MultiInstanceComponent } from '../examples/multi-instance.component'
import { FlowEditorComponent } from '../examples/flow-editor.component'
import { WhiteboardComponent } from '../examples/whiteboard.component'
import { TopologyComponent } from '../examples/topology.component'
import { OrgChartComponent } from '../examples/org-chart.component'

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'comprehensive' },
  { path: 'basic', component: BasicComponent },
  { path: 'basic2', component: Basic2Component },
  { path: 'comprehensive', component: ComprehensiveComponent },
  { path: 'customizeButtons', component: SelfHandleComponent },
  { path: 'self-handle', redirectTo: 'customizeButtons', pathMatch: 'full' },
  { path: 'moveble', component: MovebleComponent },
  { path: 'selecto', component: SelectoComponent },
  { path: 'inputTest', component: InputTestComponent },
  { path: 'bigscreen', component: BigscreenComponent },
  { path: '8k', component: EightKComponent },
  { path: 'sketch-ruler', component: EightKSketchRulerComponent },
  { path: 'multi-instance', component: MultiInstanceComponent },
  { path: 'flow-editor', component: FlowEditorComponent },
  { path: 'whiteboard', component: WhiteboardComponent },
  { path: 'topology', component: TopologyComponent },
  { path: 'org-chart', component: OrgChartComponent },
  { path: '**', redirectTo: 'comprehensive' }
]
