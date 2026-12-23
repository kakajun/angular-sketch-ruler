import { Routes } from '@angular/router'
import { BasicComponent } from '../examples/basic.component'
import { ComprehensiveComponent } from '../examples/comprehensive.component'
import { SelfHandleComponent } from '../examples/self-handle.component'
import { MultiInstanceComponent } from '../examples/multi-instance.component'

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'comprehensive' },
  { path: 'basic', component: BasicComponent },
  { path: 'comprehensive', component: ComprehensiveComponent },
  { path: 'self-handle', component: SelfHandleComponent },
  { path: 'multi-instance', component: MultiInstanceComponent },
  { path: '**', redirectTo: 'comprehensive' }
]
