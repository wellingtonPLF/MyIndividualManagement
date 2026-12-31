import {Component, EventEmitter, Inject, OnInit, Output} from '@angular/core';
import {
  CdkDragDrop,
  moveItemInArray,
  transferArrayItem,
  CdkDrag,
  CdkDropList,
  copyArrayItem, CdkDragExit
} from "@angular/cdk/drag-drop";
import {TemplateService} from "../../shared/service/template.service";
import {JanelaService} from "../../shared/service/janela.service";
import {AtividadeService} from "../../shared/service/atividade.service";
import {MAT_DIALOG_DATA, MatDialog} from "@angular/material/dialog";
import {Atividade} from "../../shared/model/atividade";
import {JanelaFactory} from "../../shared/factoryDirectory/janelaFactory";
import {Janela} from "../../shared/model/janela";
import {Router} from "@angular/router";
import {OrdemDependency} from "../../shared/solid/ordemDependency";
import {RemovalScreenDialogComponent} from "../removal-screen-dialog/removal-screen-dialog.component";
import {switchMap} from "rxjs";

/**
 * "Do List" (style 3) gathers the tasks of the whole account, so only one window can have it.
 * It is recognized by its content, which also works for windows saved before this rule.
 */
const isDoList = (janela?: Janela): boolean => janela?.subareas?.some(subarea => subarea.estilo == 3) ?? false;

@Component({
  selector: 'app-templates',
  templateUrl: './templates.component.html',
  styleUrls: ['./templates.component.scss']
})
export class TemplatesComponent implements OnInit {

  templates!: Array<any>;
  janelas!: Array<any>;
  janelas_templates!: Array<any>;
  @Output() changeEmitter = new EventEmitter<Janela>();
  //----------------- Paginação -------------------------//
  eventlength = 3;
  pageIndex: number = 1;
  wasDropped: boolean = false;
  //-----------------------------------------------------//

  transferringItem: any = undefined;
  // Windows (of any activity) using "Do List"; undefined until they are loaded.
  doListWindows?: Array<Janela>;
  // "Do List" only shows tasks, so another window is needed to create them.
  onlyWindow = false;

  constructor(private templateService: TemplateService, private dialog: MatDialog,
              @Inject(MAT_DIALOG_DATA) public data: Atividade,
              private atividadeService: AtividadeService, private  janelaService: JanelaService) {
    this.atividadeService.pesquisarPorId(this.data.idatividade).subscribe(
      it => {
        this.janelas = OrdemDependency.ordenar(it.janelas);

        this.gettingFields();
      }
    )

    this.atividadeService.pesquisarUsuarioPorIdAtividade(this.data.idatividade).subscribe({
      next: usuario => this.setWindows(usuario.atividades
        .reduce((janelas: Array<Janela>, atividade) => janelas.concat(atividade.janelas), [])),
      // At least the rules of this activity.
      error: _ => this.setWindows(this.data.janelas ?? [])
    });

    this.templateService.listar().subscribe(
      it => this.templates = it
    )
  }

  ngOnInit() {}

  private setWindows(janelas: Array<Janela>): void {
    this.doListWindows = janelas.filter(isDoList);
    this.onlyWindow = janelas.length < 2;
  }

  get doListNames(): string {
    return (this.doListWindows ?? []).map(janela => janela.nome).join(', ');
  }

  isBlocked(template: any): boolean {
    return isDoList(template?.janela_c) && (this.doListWindows?.length != 0 || this.onlyWindow);
  }

  drop(event: CdkDragDrop<any[]>, index: number) {
    if (this.isBlocked(event.previousContainer.data[event.previousIndex])) {
      return;
    }
    let idTemplate : number = 0;
    let confirmed = false;
    const template = event.previousContainer.data[event.previousIndex];
    let dialogRef = this.dialog.open(RemovalScreenDialogComponent, {
      data: { title: `Aplicar "${template.nome}" em "${this.janelas[this.indexItens(index)].nome}"?`, message: 'O conteúdo atual da janela, com as tarefas, será substituído. Esta ação não pode ser desfeita.', confirm: 'Aplicar' }
    });

    this.transferringItem = undefined;
    
    if(event.previousContainer.data.length == 1){
      transferArrayItem(event.previousContainer.data,
        event.container.data,
        event.previousIndex,
        event.currentIndex);

      idTemplate = this.janelas_templates[index][0].idtemplate;
    }
    else{
      copyArrayItem(event.previousContainer.data,
        event.container.data,
        event.previousIndex,
        event.currentIndex);

      idTemplate = this.janelas_templates[index][0].idtemplate;
    }

    dialogRef.componentInstance.deleteClick.subscribe(
      value =>{
        if (!value) {
          confirmed = true;
          const position = this.indexItens(index);
          const target = this.janelas[position];
          const boxes = this.janelas_templates[index];
          const previous = this.doListWindows;
          // Blocked (or released) right away, not only when the server answers.
          const others = (previous ?? []).filter(janela => janela.idjanela != target.idjanela);
          this.doListWindows = isDoList(boxes[0].janela_c) ? [...others, target] : others;
          this.templateService.pesquisarPorId(idTemplate).pipe(
            switchMap(result => {
              const window = JanelaFactory.criarJanela(result, target.ordem);
              window.atividade = this.data;
              window.idjanela = target.idjanela;
              window.nome = target.nome;
              return this.janelaService.atualizar(window);
            })
          ).subscribe({
            next: it => {
              this.janelas[position] = it;
              this.changeEmitter.emit(it);
            },
            error: _ => {
              this.doListWindows = previous;
              boxes.splice(0, 1);
            }
          })
        }
        else {
          this.removeBox(index)
        }
        
    })

    // Cancelled: the template was not applied, so it must not stay next to the window.
    dialogRef.afterClosed().subscribe(_ => {
      if (!confirmed) {
        this.removeBox(index);
      }
    });
  }

  entered() {
    this.transferringItem = undefined;
  }

  exited(e: CdkDragExit) {
    this.transferringItem = e.item.data;
  }

  evenPredicate (drag: CdkDrag, drop: CdkDropList){
    return drop.data.length == 0;
  }

  removeBox(index: number): void{
    this.janelas_templates[index].splice(0, 1);
  }

  gettingFields(): void{
    const fields = new Array<any>();
    for( let i = 0; i< this.eventlength; i++){
      fields.push([])
    }
    this.janelas_templates = fields;
  }

  //-----------------------------------------//
  changePage(step: number): void{
    this.pageIndex += step;
    this.gettingFields();
  }

  indexItens(index: number): number{
    return (index + (3 * (this.pageIndex - 1)));
  }

  calcPages(): number{
    if(this.janelas != undefined){
      return Math.ceil(this.janelas.length/this.eventlength)
    }
    return - 1;
  }
  //-----------------------------------------//
}
