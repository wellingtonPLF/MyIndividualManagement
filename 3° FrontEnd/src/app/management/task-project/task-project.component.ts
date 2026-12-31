import {Component, EventEmitter, HostBinding, ElementRef, HostListener, Inject, Input, OnDestroy, OnInit, Optional, Output, ViewChild} from '@angular/core';
import {CdkDragDrop, moveItemInArray, transferArrayItem} from "@angular/cdk/drag-drop";
import {MAT_DIALOG_DATA, MatDialog, MatDialogRef} from "@angular/material/dialog";
import {Subscription, filter, switchMap} from "rxjs";
import {RemovalScreenDialogComponent} from "../removal-screen-dialog/removal-screen-dialog.component";
import {ProjetoService} from "../../shared/service/projeto.service";
import {Projeto} from "../../shared/model/projeto";

type ColumnKey = 'planning' | 'fazer' | 'analise' | 'pendencia' | 'impedimentos' | 'bugs' | 'melhorias';

export interface BoardItem {
  text: string;
}

export interface BoardColumn {
  key: ColumnKey;
  title: string;
  color: string;
  items: Array<BoardItem>;
  draft: string;
}

const COLUMNS: Array<{ key: ColumnKey, title: string, color: string }> = [
  { key: 'planning', title: 'Planejamento', color: '#1D5FD6' },
  { key: 'fazer', title: 'A Fazer', color: '#7A3EB8' },
  { key: 'analise', title: 'Análise', color: '#0F7B5F' },
  { key: 'pendencia', title: 'Pendências', color: '#A16207' },
  { key: 'impedimentos', title: 'Impedimentos', color: '#B4540E' },
  { key: 'bugs', title: 'Bugs', color: '#B42318' },
  { key: 'melhorias', title: 'Melhorias', color: '#0E7490' }
];

const FILTERS: Array<{ key: ColumnKey, label: string }> = [
  { key: 'bugs', label: 'Bugs' },
  { key: 'melhorias', label: 'Melhorias' },
  { key: 'pendencia', label: 'Pendências' },
  { key: 'impedimentos', label: 'Impedidos' }
];

/**
 * Board of an "extreme" (project) task. Each column is one text field of the task, with one item
 * per line, so texts written before the board existed are still readable.
 *
 * It is shown inside the occupation (with `taskId`) or in a dialog (from the task lists).
 */
@Component({
  selector: 'app-task-project',
  templateUrl: './task-project.component.html',
  styleUrls: ['./task-project.component.scss']
})
export class TaskProjectComponent implements OnInit, OnDestroy {
  task!: Projeto;
  columns: Array<BoardColumn> = [];
  information: string = '';
  tempo: string = '';
  editing?: BoardItem;
  editText: string = '';
  loadError = false;
  saveError = false;
  saving = false;
  readonly filters = FILTERS;
  // Only this column is shown; undefined shows the whole board.
  filter?: ColumnKey;
  readonly dragDelay = { touch: 200, mouse: 0 };
  @Input() taskId?: number;
  // Embedded only: the changes were discarded and the board can be collapsed.
  @Output() cancelled = new EventEmitter<void>();
  @Output() submitClicked = new EventEmitter<any>();
  @Output() removedClicked = new EventEmitter<any>();
  private leaveTimeout: any = null;
  private initial: string = '';
  private escape?: Subscription;
  // Set when the project is deleted, so its pending changes are not saved.
  removed = false;

  @ViewChild('editInput') set editInput(input: ElementRef<HTMLInputElement> | undefined) {
    input?.nativeElement.focus();
  }

  constructor(private taskService: ProjetoService, private dialog: MatDialog,
              @Optional() private dialogRef: MatDialogRef<TaskProjectComponent> | null,
              @Optional() @Inject(MAT_DIALOG_DATA) public data: any) {
    if (this.dialogRef == null) {
      return;
    }
    // Escape goes through cancel(), so it cannot silently throw the changes away.
    this.dialogRef.disableClose = true;
    this.escape = this.dialogRef.keydownEvents()
      .pipe(filter(event => event.key == 'Escape' && !event.defaultPrevented))
      .subscribe(() => this.cancel());
  }

  @HostBinding('class.embedded') get embedded(): boolean {
    return this.dialogRef == null;
  }

  get totalItems(): number {
    return this.columns.reduce((total, column) => total + column.items.length, 0);
  }

  countItems(key: ColumnKey): number {
    return this.columns.find(column => column.key == key)?.items.length ?? 0;
  }

  toggleFilter(key: ColumnKey): void {
    this.filter = this.filter == key ? undefined : key;
  }

  get dirty(): boolean {
    return this.task != undefined && !this.removed && this.snapshot() != this.initial;
  }

  @HostListener('window:beforeunload', ['$event'])
  onUnload(event: BeforeUnloadEvent): void {
    if (this.dirty) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  ngOnInit(): void {
    this.load();
  }

  private load(): void {
    this.loadError = false;
    this.taskService.pesquisarPorId(this.taskId ?? this.data?.datakey).subscribe({
      next: it => {
        this.task = it;
        this.tempo = it.data != null ? it.data.toString() : '';
        this.information = it.information ?? '';
        this.columns = COLUMNS.map(column => ({
          ...column, draft: '', items: this.parse(it[column.key]).map(text => ({ text }))
        }));
        this.initial = this.snapshot();
      },
      error: _ => this.loadError = true
    })
  }

  ngOnDestroy(): void {
    clearTimeout(this.leaveTimeout);
    this.escape?.unsubscribe();
    // Another subarea / window was opened: there is no chance to ask, so save instead of losing it.
    if (this.embedded && this.dirty && !this.saving) {
      this.updateTask();
    }
  }

  // ---- Items ---------------------------------------------------------------------------------------

  /** Pasting several lines creates several items. */
  addItem(column: BoardColumn): void {
    column.items.push(...this.parse(column.draft).map(text => ({ text })));
    column.draft = '';
  }

  pasteItems(column: BoardColumn, event: ClipboardEvent): void {
    const text = event.clipboardData?.getData('text') ?? '';
    // A single line input would join the lines.
    if (this.parse(text).length > 1) {
      event.preventDefault();
      column.draft += text;
      this.addItem(column);
    }
  }

  startEdit(item: BoardItem): void {
    this.finishEdit();
    this.editing = item;
    this.editText = item.text;
  }

  finishEdit(): void {
    clearTimeout(this.leaveTimeout);
    const column = this.columns.find(it => it.items.includes(this.editing!));
    if (this.editing == undefined || column == undefined) {
      return;
    }
    const text = this.editText.trim();
    if (text == '') {
      this.removeItem(column, this.editing);
    }
    else {
      this.editing.text = text;
    }
    this.editing = undefined;
  }

  /**
   * Leaving the item saves it; moving the focus to its own buttons does not. It waits a little:
   * the item shrinks when it closes, which would move whatever is being clicked below it.
   */
  leaveEdit(event: FocusEvent): void {
    const item = event.currentTarget as HTMLElement;
    if (!item.contains(event.relatedTarget as Node | null)) {
      const leaving = this.editing;
      clearTimeout(this.leaveTimeout);
      this.leaveTimeout = setTimeout(() => this.editing === leaving && this.finishEdit(), 200);
    }
  }

  cancelEdit(event: Event): void {
    event.preventDefault();
    this.editing = undefined;
  }

  removeItem(column: BoardColumn, item: BoardItem): void {
    column.items = column.items.filter(it => it !== item);
    this.editing = undefined;
  }

  /** Same result as dragging, for keyboard and touch users. */
  moveItem(column: BoardColumn, item: BoardItem, key: string): void {
    const target = this.columns.find(it => it.key == key);
    this.finishEdit();
    if (target != undefined && column.items.includes(item)) {
      transferArrayItem(column.items, target.items, column.items.indexOf(item), target.items.length);
    }
  }

  drop(event: CdkDragDrop<BoardColumn>): void {
    const from = event.previousContainer.data;
    const to = event.container.data;
    if (from === to) {
      moveItemInArray(to.items, event.previousIndex, event.currentIndex);
    }
    else {
      transferArrayItem(from.items, to.items, event.previousIndex, event.currentIndex);
    }
  }

  // ---- Task ----------------------------------------------------------------------------------------

  updateTask(): void {
    if (this.saving || !this.task.nome?.trim()) {
      return;
    }
    this.finishEdit();
    // An item typed but not yet confirmed with Enter must not be lost.
    this.columns.forEach(column => this.addItem(column));
    const task: any = { ...this.task, nome: this.task.nome.trim(), information: this.information };
    this.columns.forEach(column => task[column.key] = this.serialize(column));
    task.data = null;
    if (this.tempo) {
      const [year, month, day] = this.tempo.split('-').map(Number);
      task.data = new Date(year, month - 1, day);
    }

    const sent = this.snapshot();
    this.saving = true;
    this.saveError = false;
    this.taskService.pesquisarClassePorIdTask(task.idtask).pipe(
      switchMap(classe => this.taskService.atualizar({ ...task, classe }))
    ).subscribe({
      next: result => {
        this.saving = false;
        this.columns.forEach(column => this.task[column.key] = task[column.key]);
        this.initial = sent;
        this.submitClicked.emit(result);
        this.dialogRef?.close();
      },
      // Keep the board open: closing it would lose everything that was typed.
      error: _ => {
        this.saving = false;
        this.saveError = true;
      }
    })
  }

  cancel(): void {
    if (this.saving) {
      return;
    }
    const changed = this.dirty;
    if (changed && !window.confirm('Descartar as alterações deste projeto?')) {
      return;
    }
    if (this.dialogRef != null) {
      this.dialogRef.close();
      return;
    }
    if (changed) {
      this.editing = undefined;
      this.saveError = false;
      this.load();
    }
    this.cancelled.emit();
  }

  removerTask(): void {
    const dialogRef = this.dialog.open(RemovalScreenDialogComponent, {
      data: { title: `Excluir o projeto "${this.task.nome}"?` }
    });
    dialogRef.componentInstance.deleteClick.subscribe(_ => {
      this.taskService.remover((this.task.idtask).toString()).subscribe(
        _ => {
          dialogRef.close();
          this.removed = true;
          this.removedClicked.emit();
        }
      )
    })
  }

  private parse(text: string | null | undefined): Array<string> {
    return (text ?? '').split(/\r?\n/).map(line => line.trim()).filter(line => line != '');
  }

  /** An untouched column keeps its original text (blank lines, indentation). */
  private serialize(column: BoardColumn): string {
    const original = this.task[column.key];
    const text = column.items.map(item => item.text).join('\n');
    return this.parse(original).join('\n') == text ? original : text;
  }

  private snapshot(): string {
    return JSON.stringify([this.task.nome, this.task.etiqueta, this.tempo, this.information,
      this.editing != undefined && this.editing.text != this.editText,
      this.columns.map(column => [column.draft, column.items])]);
  }
}
