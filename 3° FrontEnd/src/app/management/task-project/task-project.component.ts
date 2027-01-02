import {Component, EventEmitter, HostBinding, ElementRef, HostListener, Inject, Input, OnDestroy, OnInit, Optional, Output, ViewChild} from '@angular/core';
import {CdkDragDrop, moveItemInArray, transferArrayItem} from "@angular/cdk/drag-drop";
import {MAT_DIALOG_DATA, MatDialog, MatDialogRef} from "@angular/material/dialog";
import {Subscription, filter, switchMap} from "rxjs";
import {RemovalScreenDialogComponent} from "../removal-screen-dialog/removal-screen-dialog.component";
import {ProjetoService} from "../../shared/service/projeto.service";
import {Coluna} from "../../shared/model/coluna";
import {Projeto} from "../../shared/model/projeto";

export interface BoardItem {
  iditem?: number;
  text: string;
}

export interface BoardColumn {
  idcoluna?: number | null;
  nome: string;
  cor: string;
  items: Array<BoardItem>;
  draft: string;
}

const COLORS: Array<{ value: string, label: string }> = [
  { value: '#0067B8', label: 'Azul' },
  { value: '#7A3EB8', label: 'Roxo' },
  { value: '#BE185D', label: 'Rosa' },
  { value: '#B42318', label: 'Vermelho' },
  { value: '#B4540E', label: 'Laranja' },
  { value: '#A16207', label: 'Amarelo' },
  { value: '#15803D', label: 'Verde' },
  { value: '#0F7B5F', label: 'Verde-água' },
  { value: '#0E7490', label: 'Ciano' },
  { value: '#475569', label: 'Cinza' }
];

/**
 * Board of an "extreme" (project) task. Its columns belong to the project and can be changed here.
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
  readonly colors = COLORS;
  // Only this column is shown; undefined shows the whole board.
  filter?: BoardColumn;
  // Column whose name, color and position are being changed, and how it was before.
  editingColumn?: BoardColumn;
  private previous = { nome: '', cor: '' };
  readonly dragDelay = { touch: 200, mouse: 0 };
  @Input() taskId?: number;
  // Embedded only: the name is changed in the row of the occupation, not here.
  @Input() nome?: string;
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

  @ViewChild('columnInput') set columnInput(input: ElementRef<HTMLInputElement> | undefined) {
    input?.nativeElement.focus();
    input?.nativeElement.select();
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

  get title(): string {
    return (this.embedded ? this.nome : undefined) ?? this.task.nome ?? '';
  }

  get totalItems(): number {
    return this.columns.reduce((total, column) => total + column.items.length, 0);
  }

  toggleFilter(column: BoardColumn): void {
    this.filter = this.filter === column ? undefined : column;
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
        const colunas = it.colunas;
        if (colunas == undefined) {
          // A server without the columns: an empty board here would look like lost data.
          this.loadError = true;
          return;
        }
        this.task = it;
        this.tempo = it.data != null ? it.data.toString() : '';
        this.information = it.information ?? '';
        this.filter = undefined;
        this.editingColumn = undefined;
        this.columns = colunas.map(coluna => ({
          idcoluna: coluna.idcoluna, nome: coluna.nome, cor: coluna.cor, draft: '',
          items: coluna.itens.map(item => ({ iditem: item.iditem, text: item.texto }))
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

  // ---- Columns -------------------------------------------------------------------------------------

  addColumn(): void {
    this.closeColumn();
    const unused = COLORS.find(color => this.columns.every(column => column.cor != color.value));
    const column: BoardColumn = { nome: '', cor: (unused ?? COLORS[0]).value, items: [], draft: '' };
    this.columns.push(column);
    this.editColumn(column);
  }

  editColumn(column: BoardColumn): void {
    this.closeColumn();
    this.previous = { nome: column.nome, cor: column.cor };
    this.editingColumn = column;
  }

  /** Without a name, a new column is given up and an old one gets its name back. */
  closeColumn(keep = true): void {
    const column = this.editingColumn;
    if (column == undefined) {
      return;
    }
    this.editingColumn = undefined;
    column.nome = column.nome.trim();
    if (!keep) {
      column.cor = this.previous.cor;
    }
    if (keep && column.nome != '') {
      return;
    }
    if (this.previous.nome == '' && column.items.length == 0 && column.draft.trim() == '') {
      this.dropColumn(column);
    }
    else {
      column.nome = this.previous.nome || 'Nova coluna';
    }
  }

  cancelColumn(event: Event): void {
    event.preventDefault();
    this.closeColumn(false);
  }

  shiftColumn(column: BoardColumn, step: number): void {
    const index = this.columns.indexOf(column);
    moveItemInArray(this.columns, index, index + step);
  }

  removeColumn(column: BoardColumn): void {
    const total = column.items.length;
    if (total > 0 && !window.confirm(`Excluir a coluna "${column.nome}" e ${total == 1 ? 'o item dela' : `os ${total} itens dela`}?`)) {
      return;
    }
    this.editingColumn = undefined;
    this.dropColumn(column);
  }

  private dropColumn(column: BoardColumn): void {
    this.columns = this.columns.filter(it => it !== column);
    if (this.filter === column) {
      this.filter = undefined;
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
  moveItem(column: BoardColumn, item: BoardItem, target: BoardColumn): void {
    this.finishEdit();
    if (column.items.includes(item)) {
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
    if (this.saving || !this.title.trim()) {
      return;
    }
    this.finishEdit();
    this.closeColumn();
    // An item typed but not yet confirmed with Enter must not be lost.
    this.columns.forEach(column => this.addItem(column));
    const task: any = { ...this.task, nome: this.title.trim(), information: this.information };
    // What was sent, in case the board changes before the answer.
    const board = this.columns.map(column => ({ column, items: [...column.items] }));
    task.colunas = board.map(({ column, items }): Coluna => ({
      idcoluna: column.idcoluna, nome: column.nome, cor: column.cor,
      itens: items.map(item => ({ iditem: item.iditem, texto: item.text }))
    }));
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
        // The answer has the same order; the next save must not create the new ones again.
        board.forEach(({ column, items }, index) => {
          const saved = result.colunas?.[index];
          column.idcoluna = saved?.idcoluna ?? column.idcoluna;
          items.forEach((item, position) => item.iditem = saved?.itens[position]?.iditem ?? item.iditem);
        });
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

  /** Lines of a typed or pasted text. */
  private parse(text: string | null | undefined): Array<string> {
    return (text ?? '').split(/\r?\n/).map(line => line.trim()).filter(line => line != '');
  }

  private snapshot(): string {
    return JSON.stringify([this.task.nome, this.task.etiqueta, this.tempo, this.information,
      this.editing != undefined && this.editing.text != this.editText,
      this.columns.map(column => [column.nome, column.cor, column.draft, column.items.map(item => item.text)])]);
  }
}
