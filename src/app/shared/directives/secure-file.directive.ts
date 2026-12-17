import { Directive, HostBinding, HostListener, Input, inject } from '@angular/core';
import { FileViewerService } from '../../core/services/file-viewer.service';

@Directive({
  selector: 'a[appSecureFile]',
  standalone: true
})
export class SecureFileDirective {
  private readonly fileViewer = inject(FileViewerService);

  @Input('appSecureFile') fileRef: string | null | undefined = null;

  @HostBinding('attr.href')
  get hrefAttr(): string | null {
    return this.fileRef ? '#documento' : null;
  }

  @HostBinding('style.cursor')
  get cursorStyle(): string | null {
    return this.fileRef ? 'pointer' : null;
  }

  @HostListener('click', ['$event'])
  onClick(event: MouseEvent): void {
    if (!this.fileRef) return;
    event.preventDefault();
    event.stopPropagation();
    this.fileViewer.open(this.fileRef);
  }
}
