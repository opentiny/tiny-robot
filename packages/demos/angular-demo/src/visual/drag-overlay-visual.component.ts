import { ChangeDetectionStrategy, Component } from '@angular/core'
import { TrDragOverlayComponent } from '@opentiny/tiny-robot-angular'

@Component({
  selector: 'app-drag-overlay-visual',
  imports: [TrDragOverlayComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <section class="visual-stage-box">
      <div #target class="visual-stage-placeholder-box">
        <span>拖拽文件到此区域上传</span>
        <tr-drag-overlay
          [isDragging]="true"
          [dragTarget]="target"
          overlayTitle="释放文件以上传"
          [overlayDescription]="['支持 PDF、Markdown、PNG（单文件 ≤ 10MB）']"
        />
      </div>
    </section>
  `,
})
export class DragOverlayVisualComponent {}
