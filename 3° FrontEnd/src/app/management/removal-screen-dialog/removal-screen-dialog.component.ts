import {Component, EventEmitter, Inject, Optional, Output} from '@angular/core';
import {MAT_DIALOG_DATA} from "@angular/material/dialog";

export interface ConfirmData {
  title: string;
  message?: string;
  confirm?: string;
  // Not an exclusion: the button is not red.
  safe?: boolean;
}

/** Confirmation of a removal (or of another action that cannot be undone). */
@Component({
  selector: 'app-screen-dialog',
  templateUrl: './screen-dialog.component.html',
  styleUrls: ['./screen-dialog.component.scss']
})
export class RemovalScreenDialogComponent {

  @Output() deleteClick = new EventEmitter<any>();
  @Output() cancelClick = new EventEmitter<any>();
  readonly data: ConfirmData;

  constructor(@Optional() @Inject(MAT_DIALOG_DATA) data: ConfirmData | null) {
    this.data = data ?? { title: 'Excluir este item?' };
  }

  remover(): void{
    this.deleteClick.emit()
  }

  onCancel() {
    this.cancelClick.emit();
  }
}
