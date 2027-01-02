import {Component, EventEmitter, Input, OnInit, Output, QueryList, SimpleChanges, ViewChildren} from '@angular/core';
import {Classe} from "../../shared/model/classe";
import {Task} from "../../shared/model/task";
import {ClasseService} from "../../shared/service/classe.service";
import {Router} from "@angular/router";
import {TemplateService} from "../../shared/service/template.service";
import {OrdemDependency} from "../../shared/solid/ordemDependency";
import {ClasseFactory} from "../../shared/factoryDirectory/classeFactory";
import {TaskDialogComponent} from "../task-dialog/task-dialog.component";
import {MatDialog, MatDialogRef} from "@angular/material/dialog";
import {forkJoin, switchMap} from "rxjs";
import {TaskFactory} from "../../shared/factoryDirectory/taskFactory";
import {TaskService} from "../../shared/service/task.service";
import {ClasseCreationComponent} from "../classe-creation/classe-creation.component";
import {CasualService} from "../../shared/service/casual.service";
import {ProjetoService} from "../../shared/service/projeto.service";
import {Projeto} from "../../shared/model/projeto";
import {Casual} from "../../shared/model/casual";
import {TaskProjectComponent} from "../task-project/task-project.component";
import {RemovalScreenDialogComponent} from "../removal-screen-dialog/removal-screen-dialog.component";
import { RegistryStore } from 'src/app/shared/ngRx/registryStore';
import { DataService } from 'src/app/shared/service/data.service';
import { trackByEntity, trackByIndex } from 'src/app/shared/utils/track-by';

export interface CarouselCard {
  nome: string;
  meta?: string;
  today?: boolean;
  status?: string;
  icon?: string;
  statusLabel?: string;
}

@Component({
  selector: 'app-carousel',
  templateUrl: './carousel.component.html',
  styleUrls: ['./carousel.component.scss']
})
export class CarouselComponent implements OnInit {
  lista!: Array<any>;
  @Input() subareaTipo!: string;
  @Input() objeto!: any;
  // Every class of the occupation, when it can have more than one (style 1). Needed to save one
  // class without dropping the others from the store.
  @Input() classes?: Array<Classe>;
  // The class after a local change, so the other lanes of the same class do not keep an old copy.
  @Output() objetoChange = new EventEmitter<any>();
  @Input() dificuldade!: string;
  @Input() qntItens: number = 2;
  // List mode (dificuldade 'any': "Minhas Tarefas", "Pendentes", "Indefinidos"): a task saved or
  // removed here can enter or leave any of the lists, so the parent reloads them all.
  @Output() changed = new EventEmitter<void>();
  //Usado para saber qual pagina está sendo exibida na lista
  escolhido!: number;
  pages!: number;
  resto!: number;
  //Usado quando o button add for removido
  showAdd: number = 1;

  // Arrays used by the template's *ngFor. They are rebuilt only when the list changes; before,
  // counter() allocated new arrays (and borderDate() new Dates) on every change detection.
  pagesArr: Array<undefined> = [];
  itemsArr: Array<undefined> = [];
  restoArr: Array<undefined> = [];
  fillerArr: Array<undefined> = [];
  private today: string = '';

  // View model of the cards (computed in paginas(), not on every change detection).
  // Projects are rows that open in the page, the rest are cards (with their position in `lista`).
  projectRows: Array<{ task: Task, card: CarouselCard }> = [];
  gridCards: Array<{ index: number, card: CarouselCard }> = [];
  laneLabel?: string;
  laneColor?: string;
  laneTime?: string;
  addLabel: string = 'Nova tarefa';
  readonly trackByIndex = trackByIndex;

  // Projects open inside the occupation, one at a time. A board is created when first opened.
  openProject?: number;
  loadedProjects = new Set<number>();
  // Project whose new name could not be saved.
  renameError?: number;
  @ViewChildren(TaskProjectComponent) private boards?: QueryList<TaskProjectComponent>;
  private static readonly LANE_COLORS: { [key: string]: string } = {
    easy: 'var(--mym-easy)', medium: 'var(--mym-medium)', hard: 'var(--mym-hard)', extreme: 'var(--mym-extreme)'
  };
  private static readonly STATUS: { [key: string]: { status: string, icon: string, statusLabel: string } } = {
    success: { status: 'done', icon: '✓', statusLabel: 'Feita' },
    problem: { status: 'problem', icon: '✕', statusLabel: 'Problema' },
    undone: { status: 'todo', icon: '○', statusLabel: 'A fazer' }
  };
  private objetoKey?: string;

  constructor(public classeService: ClasseService,
    private registry: RegistryStore, private dataService: DataService, 
    private dialog: MatDialog, public templateService: TemplateService,
    private casualService: CasualService, private projetoService: ProjetoService) {
  }

  ngOnInit(): void {}

  ngOnChanges(): void {
    // Reset it too: once set to 0 it used to stay 0 even after the difficulty changed.
    this.showAdd = this.dificuldade == 'any' ? 0 : 1;
    this.today = this.todayString();
    const isTaskLane = this.objeto?.objectType == 'Classe' && this.dificuldade && this.dificuldade != 'any';
    this.laneLabel = isTaskLane ? this.dificuldade : undefined;
    this.laneColor = CarouselComponent.LANE_COLORS[this.dificuldade] ?? 'var(--mym-subtle)';
    this.laneTime = TaskFactory.definirTempo(this.dificuldade).slice(0, 2).replace(/^0/, '') + 'h';
    this.addLabel = this.objeto?.objectType == 'Ocupacao' ? 'Nova classe' : this.inlineProjects ? 'Novo projeto' : 'Nova tarefa';
    // Keep the current page when the same entity is refreshed (it is re-fetched after every edit);
    // go back to the first page only when a different entity is shown.
    const key = this.objeto?.objectType ? `${trackByEntity(0, this.objeto)}:${this.dificuldade}:${this.subareaTipo}` : 'list';
    if (key != this.objetoKey || this.escolhido == undefined) {
      this.escolhido = 0;
      this.objetoKey = key;
    }
    if(this.objeto != undefined){
      if(this.objeto.objectType == "Ocupacao"){
        this.lista = OrdemDependency.ordenar(this.objeto.classes);
      }
      else if(this.objeto.objectType == "Classe"){
        // The subarea type is 'projeto' (lower case); comparing with 'Projeto' always failed,
        // so project subareas listed the casual tasks.
        if (this.subareaTipo == "projeto") {
          const listaRef = this.refatorarLista(this.objeto.projeto);
          this.lista = OrdemDependency.ordenar(listaRef);
        }
        else {
          const listaRef = this.refatorarLista(this.objeto.casual);
          this.lista = OrdemDependency.ordenar(listaRef)
        }
      }
      else {
        this.lista = [...this.objeto]
      }      
      this.paginas()
    }  
  }

  // `objeto` comes from the NgRx store, which freezes it: never mutate its lists, replace them.
  refatorarLista(list: Array<Task> | undefined): Array<Task>{
    return (list ?? []).filter( (item: Task) => item.dificuldade == this.dificuldade && item.etiqueta != 'success')
  }

  /**
   * `lista` only holds the tasks of this carousel's difficulty that are not done yet, so it cannot be
   * saved as the class' whole `casual` list (that dropped every other task from the store).
   * This replaces / removes just the edited task inside the complete list.
   */
  private syncCasual(original: any, replacement?: any): Array<any> {
    const casual = [...(this.objeto?.casual ?? [])];
    const position = casual.indexOf(original);
    if (position >= 0) {
      if (replacement != undefined) {
        casual.splice(position, 1, replacement);
      }
      else {
        casual.splice(position, 1);
      }
    }
    else if (replacement != undefined) {
      casual.push(replacement);
    }
    return casual;
  }

  private isListMode(): boolean {
    return this.dificuldade == 'any';
  }

  /**
   * The server sends `data` as 'yyyy-MM-dd' (or null), the offline dialog sends a Date.
   * The old `isNaN(result.data)` was true for every date string, so the date was erased locally
   * after each save (and the "today" border disappeared).
   */
  private normalizeDate(data: any): any {
    if (data == null || data === '') {
      return undefined;
    }
    const date = data instanceof Date ? data : new Date(data);
    if (isNaN(date.getTime())) {
      return undefined;
    }
    return typeof data == 'string' ? data : date.toISOString().slice(0, 10);
  }

  get inlineProjects(): boolean {
    return this.subareaTipo == 'projeto' && this.objeto?.objectType == 'Classe' && !this.isListMode();
  }

  /** Lists with both kinds of tasks show each one under its own title. */
  get grouped(): boolean {
    return this.isListMode() && this.gridCards.length > 0 && this.projectRows.length > 0;
  }

  private isProject(item: any): boolean {
    return this.inlineProjects || (this.isListMode() && item?.dificuldade == 'extreme');
  }

  readonly trackByTask = (index: number, row: { task: Task }) => trackByEntity(index, row.task);

  toggleProject(task: Task): void {
    this.openProject = this.openProject == task.idtask ? undefined : task.idtask;
    this.loadedProjects.add(task.idtask);
  }

  hasUnsaved(task: Task): boolean {
    return this.boards?.some(board => board.taskId == task.idtask && board.dirty) ?? false;
  }

  /** Only the name is changed: the board stays as it is on the server, even if it has unsaved changes here. */
  renameProject(task: Task, input: HTMLInputElement): void {
    const nome = input.value.trim();
    input.value = nome || task.nome;
    if (nome == '' || nome == task.nome) {
      return;
    }
    this.renameError = undefined;
    forkJoin([this.projetoService.pesquisarPorId(task.idtask), this.projetoService.pesquisarClassePorIdTask(task.idtask)]).pipe(
      switchMap(([projeto, classe]) => {
        const { colunas, ...saved } = projeto;
        const data: any = saved.data ? new Date(`${saved.data}T00:00:00`) : null;
        return this.projetoService.atualizar({ ...saved, nome, data, classe } as any);
      })
    ).subscribe({
      next: result => this.projectSaved(task.idtask, result),
      error: _ => {
        input.value = task.nome;
        this.renameError = task.idtask;
      }
    });
  }

  projectSaved(idtask: number, result: any): void {
    result.data = this.normalizeDate(result.data);
    if (this.isListMode()) {
      this.replaceInList(idtask, result);
      return;
    }
    this.syncProjeto(idtask, result);
    this.refreshProjects();
  }

  removeProject(task: Task): void {
    const dialogRef = this.dialog.open(RemovalScreenDialogComponent, {
      data: { title: `Excluir o projeto "${task.nome}"?` }
    });
    dialogRef.componentInstance.deleteClick.subscribe(() => {
      this.projetoService.remover(task.idtask.toString()).subscribe(() => {
        dialogRef.close();
        // A collapsed board with unsaved changes would save the deleted project when destroyed.
        this.boards?.filter(board => board.taskId == task.idtask).forEach(board => board.removed = true);
        this.loadedProjects.delete(task.idtask);
        if (this.isListMode()) {
          this.replaceInList(task.idtask);
          return;
        }
        this.syncProjeto(task.idtask);
        this.refreshProjects();
      });
    });
  }

  /** List mode: shows the change at once; the parent then reloads, as the task may belong to another list. */
  private replaceInList(idtask: number, replacement?: any): void {
    const index = this.lista.findIndex(item => item.idtask == idtask);
    if (index >= 0) {
      this.lista.splice(index, 1, ...(replacement != undefined ? [replacement] : []));
      this.paginas();
    }
    this.changed.emit();
  }

  private refreshProjects(): void {
    this.lista = OrdemDependency.ordenar(this.refatorarLista(this.objeto.projeto));
    this.paginas();
  }

  private updateObjeto(objeto: any): void {
    this.objeto = objeto;
    this.objetoChange.emit(objeto);
  }

  /** Replaces (or removes, without `replacement`) a project task in the class. */
  private syncProjeto(idtask: number, replacement?: any): void {
    const projeto = (this.objeto?.projeto ?? [])
      .filter((item: any) => replacement != undefined || item.idtask != idtask)
      .map((item: any) => item.idtask == idtask ? replacement : item);
    this.updateObjeto({...this.objeto, projeto});
  }

  private async saveCasual(casual: Array<any>): Promise<void> {
    // In the late / undefined lists (dificuldade 'any') `objeto` is a plain array, not a class:
    // writing it into the store replaced the selected occupation's classes with garbage.
    if (this.objeto?.objectType != 'Classe') {
      return;
    }
    const saveClass: Classe = {...this.objeto};
    saveClass.casual = casual;
    this.updateObjeto(saveClass);
    const key = trackByEntity(0, saveClass);
    const classes = (this.classes ?? [saveClass]).map(item => trackByEntity(0, item) == key ? saveClass : item);
    await this.registry.dispatcher('class', classes);
  }

  add(): void{
    if(this.objeto.objectType == 'Ocupacao'){
      let classe!: Classe;
      const ordem = this.lista.length != 0 ? this.lista[this.lista.length - 1].ordem + 1 : 0;

      this.templateService.pesquisarPorId(1).subscribe(
        {
          next: result => {
          const subarea = result.janela_c.subareas[0]
          classe = ClasseFactory.criarClasse(subarea.ocupacoes[0], ordem, subarea.tipo);
          classe.nome = "New";
          classe.ocupacao = this.objeto;
          this.classeService.inserir(classe).subscribe(
            it => {
              this.lista.push(it)
              this.paginas()
              if(this.resto == 0){
                this.right()
              }
            }
          )
        },
        error: (_) => {}
      })
    }
    else if (this.objeto.objectType == 'Classe'){
      let listTask!: Array<Task>;
      let ordem = 0;
      this.classeService.pesquisarPorId(this.objeto.idclasse).subscribe(
        {
          next: result => {
          if(this.subareaTipo == 'projeto'){
            if (result.projeto.length != 0){
              listTask = OrdemDependency.ordenar(result.projeto);
              ordem = listTask[result.projeto.length - 1].ordem + 1;
            }
            let task!: Projeto;
            task = TaskFactory.criarProjetoTask(this.dificuldade, ordem, result);
            this.projetoService.inserir(task).subscribe(
              it => {
                this.lista.push(it)
                this.updateObjeto({...this.objeto, projeto: [...(this.objeto.projeto ?? []), it]});
                if (this.inlineProjects) {
                  this.openProject = it.idtask;
                  this.loadedProjects.add(it.idtask);
                }
                this.paginas()
                if(this.resto == 0){
                  this.right()
                }
              }
            )
          }
          else if(this.subareaTipo == 'casual'){
            if (result.casual.length != 0){
              listTask = OrdemDependency.ordenar(result.casual);
              ordem = listTask[result.casual.length - 1].ordem + 1;
            }
            let task!: Casual;
            task = TaskFactory.criarCasualTask(this.dificuldade, ordem, result);
            this.casualService.inserir(task).subscribe(
              it => {
                this.lista.push(it)
                this.updateObjeto({...this.objeto, casual: [...(this.objeto.casual ?? []), it]});
                this.paginas()
                if(this.resto == 0){
                  this.right()
                }
              }
            )
          }
        },
        error: (_) => {
          if(this.subareaTipo == 'casual'){
            this.dataService.getData('null_object', 'first_template').subscribe(
              async it => {
                if (this.objeto.casual.length != 0){
                  listTask = OrdemDependency.ordenar(this.objeto.casual);
                  ordem = listTask[this.objeto.casual.length - 1].ordem + 1;
                }
                let task!: Casual;
                const classe = it.janela_c.subareas[0].ocupacoes[0].classes[0]
                task = TaskFactory.criarCasualTask(this.dificuldade, ordem, classe);
                const newTask = {...task};
                this.lista.push(newTask);
                this.paginas()
                await this.saveCasual([...(this.objeto.casual ?? []), newTask]);
              }
            )
          }
          else if(this.subareaTipo == 'projeto'){}
        }
      })
    }
  }

  openTaskDialog(index: number, task: Task): void {
    if(this.subareaTipo == 'casual' ||
      (task.dificuldade == 'easy' || task.dificuldade == 'medium' || task.dificuldade == 'hard')){
      let dialogRef = this.dialog.open(TaskDialogComponent, {
        data:{
          datakey: index,
          key: { casual: this.lista }
        },
        panelClass: 'taskFile'
      });

      dialogRef.componentInstance.submitClicked.subscribe(
        async result => {
          const original = this.lista[index];
          result.data = this.normalizeDate(result.data);
          if (this.isListMode()) {
            // Before, any task without a date was dropped here (`data == null`), so saving an
            // undated task (e.g. only changing its etiqueta) made it vanish from "Minhas Tarefas"
            // and "Indefinidos" until the next reload. Keep it and let the parent re-evaluate.
            this.lista.splice(index, 1, result)
            this.paginas()
            this.changed.emit();
            return;
          }
          // Done tasks are hidden in the class carousels (see refatorarLista).
          if(result.etiqueta == 'success'){
            this.lista.splice(index, 1)
            this.paginas()
          }
          else{
            this.lista.splice(index, 1, result)
            this.paginas()
          }
          await this.saveCasual(this.syncCasual(original, result));
        }
      );

      dialogRef.componentInstance.removedClicked.subscribe(
        async _ => {
          dialogRef.close()
          const original = this.lista[index];
          this.lista.splice(index, 1)
          this.paginas()
          if (this.isListMode()) {
            this.changed.emit();
            return;
          }
          await this.saveCasual(this.syncCasual(original));
        }
      )
    }
  }

  openClassDialog(index: number): void{
    let dialogRef = this.dialog.open(ClasseCreationComponent, {
      data:{
        datakey: (this.lista[index].idclasse)
      },
      panelClass: 'full-screen-modal'
    })

    dialogRef.componentInstance.updateClick.subscribe(
      result => {
        this.lista.splice(index, 1, result)
        this.paginas()
      }
    );

    dialogRef.componentInstance.removedClick.subscribe(
      it => {
        dialogRef.close()
        this.lista.splice(index, 1)
        this.paginas()
      }
    )
  }

  // ---------------------------------------------------------------------------------------------------

  private toCard(item: any): CarouselCard {
    if (item == undefined) {
      return { nome: '' };
    }
    if (item.objectType == 'Classe') {
      const open = (item.casual ?? []).filter((t: any) => t.etiqueta != 'success').length + (item.projeto ?? []).filter((t: any) => t.etiqueta != 'success').length;
      return { nome: item.nome, meta: `${open} ${open == 1 ? 'tarefa aberta' : 'tarefas abertas'}` };
    }
    const status = CarouselComponent.STATUS[item.etiqueta] ?? CarouselComponent.STATUS['undone'];
    const today = this.borderDate(item);
    return { nome: item.nome, meta: today ? 'Hoje' : this.formatDate(item.data), today, ...status };
  }

  private formatDate(data: any): string {
    if (data == null || data === '') {
      return 'Sem data';
    }
    const match = typeof data == 'string' ? data.match(/^(\d{4})-(\d{2})-(\d{2})/) : null;
    const date = match ? new Date(+match[1], +match[2] - 1, +match[3]) : new Date(data);
    if (isNaN(date.getTime())) {
      return 'Sem data';
    }
    return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '');
  }

  private todayString(): string {
    const today = new Date()
    const year = today.getFullYear()
    let month: String | number = today.getMonth() + 1
    let day: String | number = today.getDate()
    if(month < 10){
      month = `0${month}`
    }
    if(day < 10){
      day = `0${day}`
    }
    return `${year}-${month}-${day}`
  }

  borderDate(lista: any): boolean{
    return lista != undefined && this.today == lista.data
  }

  left(): void{
    if(this.escolhido != 0){
      this.escolhido -= 1;
    }
  }

  right(): void{
    if(this.lista != undefined && this.escolhido < this.maxPage()){
      this.escolhido += 1;
    }
  }

  private maxPage(): number {
    if (this.lista == undefined) {
      return 0;
    }
    if (this.resto == 0 && this.dificuldade == 'any' && this.lista.length != 0) {
      return this.calc() - 1;
    }
    return this.calc();
  }

  calc(): number{
    const listLenght = this.lista.length ?? 0;
    const result = (listLenght/this.qntItens);
    return Math.floor(result);
  }

  paginas(): void{
    if(this.lista != undefined){
      this.pages = this.calc();
      this.resto = this.lista.length - this.multiplo();
      this.pagesArr = this.counter(this.pages);
      this.itemsArr = this.counter(this.qntItens);
      this.restoArr = this.counter(this.resto);
      this.fillerArr = this.counter(Math.max(0, this.qntItens - this.resto - this.showAdd));
      this.projectRows = [];
      this.gridCards = [];
      this.lista.forEach((item, index) => {
        const card = this.toCard(item);
        if (this.isProject(item)) {
          this.projectRows.push({ task: item, card });
        }
        else {
          this.gridCards.push({ index, card });
        }
      });
      // After removals (or a refresh with fewer items) the current page may no longer exist.
      const maxPage = this.maxPage();
      if (this.escolhido > maxPage) {
        this.escolhido = Math.max(0, maxPage);
      }
    }
  }

  multiplo(): number{
    return this.calc() * this.qntItens
  }

  counter(qnt: number): Array<undefined> {
    return new Array(Math.max(0, qnt));
  }

  show(index: any): void{
    if(this.objeto.objectType == 'Ocupacao'){
      this.openClassDialog(index)
    }
    else{
      this.openTaskDialog(index, this.lista[index])
    }
  }
}
