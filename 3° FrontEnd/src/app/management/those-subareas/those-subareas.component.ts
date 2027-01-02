import {Component, EventEmitter, OnInit, Output, QueryList, ViewChildren} from '@angular/core';
import {CdkDrag, CdkDragDrop, CdkDragMove} from "@angular/cdk/drag-drop";
import {Subarea} from "../../shared/model/subarea";
import {Janela} from "../../shared/model/janela";
import {JanelaService} from "../../shared/service/janela.service";
import {TemplateService} from "../../shared/service/template.service";
import {SubareaService} from "../../shared/service/subarea.service";
import {SubareaFactory} from "../../shared/factoryDirectory/subareaFactory";
import {EditDialogComponent} from "../edit-dialog/edit-dialog.component";
import {MatDialog} from "@angular/material/dialog";
import {OrdemDependency} from "../../shared/solid/ordemDependency";
import {RemovalScreenDialogComponent} from "../removal-screen-dialog/removal-screen-dialog.component";
import { Observable, Subscription, of } from 'rxjs';
import { Store } from '@ngrx/store';
import { RegistryStore } from 'src/app/shared/ngRx/registryStore';
import { DataService } from 'src/app/shared/service/data.service';
import { trackByEntity } from 'src/app/shared/utils/track-by';
import { closestGap, movedIndex, reorder } from 'src/app/shared/utils/reorder';
import { MensagemService } from 'src/app/shared/service/mensagem.service';

@Component({
  selector: 'app-those-subareas',
  templateUrl: './those-subareas.component.html',
  styleUrls: ['./those-subareas.component.scss']
})
export class ThoseSubareasComponent implements OnInit {
  index!: number;
  janela!: Janela;

  subareas!: Array<Subarea>;
  subarea$!: Observable<any>;
  subareas_limit: number = 50;
  
  subarea!: Subarea;
  templateName!: String;
  selectedSubarea!: Subarea;
  subareaSubscription!: Subscription;
  private subareaRequest?: Subscription;
  private templateRequest?: Subscription;
  readonly trackByEntity = trackByEntity;

  savingOrder = false;
  // While dragging: the gap between the subareas where it will be dropped.
  dropGap?: number;
  readonly dragDelay = { touch: 200, mouse: 0 };
  @ViewChildren(CdkDrag) private pills!: QueryList<CdkDrag>;

  @Output() subareaEmitter = new EventEmitter<Subarea>();

  constructor(public janelaService: JanelaService, private store: Store<any>, private registry: RegistryStore,
              public templateService: TemplateService, public dialog: MatDialog, private dataService: DataService,
              public subareaService: SubareaService, private mensagem: MensagemService) {
    this.subarea$ = this.store.select('subareaReducer');
  }

  ngOnInit(): void {
    this.index = 0;
    this.subareaSubscription = this.subarea$.subscribe(
      it => {
        if (!it.local) {
          this.janela = {...it.parent};
          if (it.list.length != 0) {
            this.index = it.position
            // Cancel in-flight requests so a slow, older response cannot overwrite a newer selection.
            this.subareaRequest?.unsubscribe();
            if (it.fresh) {
              // The workspace has just loaded the whole activity tree: no need to GET the window again.
              this.applySubareas(OrdemDependency.ordenar([...it.list]), it.position, true);
            }
            else {
              this.subareaRequest = this.janelaService.pesquisarPorId(it.parent.idjanela).subscribe({
                next: result => {
                  this.applySubareas(OrdemDependency.ordenar(result.subareas), it.position, true);
                },
                error: (_) => {
                  this.applySubareas(OrdemDependency.ordenar([...it.list]), it.position);
                }
              })
            }
            this.templateRequest?.unsubscribe();
            this.templateRequest = this.janelaService.pesquisarTemplateByIdJanela(this.janela.idjanela).subscribe({
              next: result => {
                if(result != null){
                  this.templateName = result.nome;
                }
              },
              error: (_) => {
                this.templateName = "Default";
              }
            })
          }
        }
        else if (this.subareas && this.index != it.position && this.subareas[it.position]) {
          // Another subarea was selected: show it and start from its first occupation.
          this.selectSubarea(it.position);
          this.store.dispatch({type: 'ocupation', payload: { position: 0, list: [...this.subareas[it.position].ocupacoes], parent: this.subareas[it.position] }})
        }
      }
    )
  }

  private applySubareas(subareas: Array<Subarea>, position: number, fresh: boolean = false): void {
    this.subareas = subareas;
    if (this.subareas.length == 0) {
      return;
    }
    const safePosition = (position != undefined && position < this.subareas.length) ? position : 0;
    if (safePosition != position) {
      this.index = safePosition;
      this.store.dispatch({type: 'subarea', payload: { list: [...this.subareas], position: safePosition, local: true }})
    }
    // Before, the first subarea was always emitted, so the workspace rendered the style
    // (nominal / geral / list) of subarea 0 while showing the occupations of another one.
    this.selectSubarea(safePosition);
    this.store.dispatch({type: 'ocupation', payload: { list: [...this.subareas[safePosition].ocupacoes], parent: this.subareas[safePosition], fresh }})
  }

  private selectSubarea(position: number): void {
    this.subarea = this.subareas[position];
    this.selectedSubarea = this.subarea;
    this.subareaEmitter.emit(this.subarea);
  }

  ngOnDestroy(): void {
    if (this.subareaSubscription) {
      this.subareaSubscription.unsubscribe();
    }
    this.subareaRequest?.unsubscribe();
    this.templateRequest?.unsubscribe();
  }


  addSubarea(): void{
    if(this.subareas.length < this.subareas_limit){
      let subarea!: Subarea;
      const ordem = this.subareas[this.subareas.length - 1].ordem + 1;

      this.templateService.pesquisarPorId(1).subscribe(
        {
          next: result => {
          subarea = SubareaFactory.criarSubarea(result, ordem);
          subarea.nome = '. . .';
          subarea.janela = this.janela;
          this.subareaService.inserir(subarea).subscribe(
            async it => {
              this.subareas.push(it)
              // Also in the store: edits inside of the new subarea are written there.
              await this.registry.dispatcher('subarea', [...this.subareas]);
            }
          )
        },
        error: (_) => {
          this.dataService.getData('null_object', 'first_template').subscribe(
            async it => {
              subarea = SubareaFactory.criarSubarea(it, ordem);
              subarea.nome = '. . .';
              this.subareas.push({...subarea})
              this.janela.subareas = [...this.subareas];
              await this.registry.dispatcher('subarea', [...this.subareas]);
            }
          )
        }
      })
    }
  }

  editarSubarea(index?: number): void{
    const value = (index == undefined) ? this.subareas.indexOf(this.subarea) : index;
    const subarea = this.subareas[value];
    let dialogRef = this.dialog.open(EditDialogComponent, {
      data:{
        type: ("subarea"),
        datakey: (subarea.idsubarea? subarea.idsubarea: subarea.ordem).toString(),
        key: this.janela
      }
    });

    dialogRef.componentInstance.submitClicked.subscribe(
      {
        next: async (result: any) => {
          this.subareas.splice(value, 1, result)
          await this.registry.dispatcher('subarea', [...this.subareas]);
        },
        error: (_: any) => {
          console.log("ERROR EDIT SUBAREA!")
        }
      }
    );
  }

  deleteSubarea(index?: number): void{
    const value = (index == undefined) ? this.subareas.indexOf(this.subarea) : index;
    if(value != 0) {
      let dialogRef = this.dialog.open(RemovalScreenDialogComponent, {
      data: { title: `Excluir a subárea "${this.subareas[value].nome}"?`, message: 'As ocupações e tarefas dela também serão excluídas. Esta ação não pode ser desfeita.' }
    });
      dialogRef.componentInstance.deleteClick.subscribe(
        _ => {
          const id = this.subareas[value].idsubarea;
          const remove = async () => {
            if (value <= this.index) {
              // The selected one was removed or moves one position up.
              this.index -= 1;
            }
            this.subareas.splice(value, 1);
            this.subarea = this.subareas[this.index];
            this.selectedSubarea = this.subarea;
            this.subareaEmitter.emit(this.subarea);
            await this.registry.dispatcher('subarea', [...this.subareas], this.index);
          };
          this.subareaService.remover(id).subscribe({
            next: remove,
            // Without an account the subarea only exists here.
            error: _ => id ? this.mensagem.error('Não foi possível excluir a subárea.') : remove()
          })
        }
      )
    }
  }

  dragSubarea(event: CdkDragMove): void {
    // The dragged pill itself is out of the row; its placeholder keeps its place.
    const rects = this.pills.map(pill => (pill === event.source ? pill.getPlaceholderElement() : pill.element.nativeElement).getBoundingClientRect());
    this.dropGap = closestGap(rects, event.pointerPosition.x - window.scrollX, event.pointerPosition.y - window.scrollY);
  }

  dropSubarea(event: CdkDragDrop<any>): void {
    const from = event.previousIndex;
    const gap = this.dropGap ?? from;
    this.dropGap = undefined;
    this.moverSubarea(from, gap > from ? gap - 1 : gap);
  }

  moverSubarea(from: number, to: number): void {
    if (this.savingOrder || from == to || to < 0 || to >= this.subareas.length) {
      return;
    }
    const previous = this.subareas;
    const janela = this.janela.idjanela;
    const reordered = reorder(previous, from, to);
    this.showOrder(reordered, movedIndex(this.index, from, to));

    const ids = reordered.map(subarea => subarea.idsubarea);
    // Without an account the subareas have no id and only exist in the store.
    const save$: Observable<any> = ids.every(id => !!id) ? this.subareaService.reordenar(ids) : of(null);
    // Another window may have been opened meanwhile.
    const isCurrent = () => this.subareas === reordered && this.janela.idjanela == janela;
    this.savingOrder = true;
    save$.subscribe({
      next: async () => {
        this.savingOrder = false;
        if (isCurrent()) {
          await this.registry.dispatcher('subarea', [...reordered], this.index);
        }
      },
      error: () => {
        this.savingOrder = false;
        this.mensagem.error('Não foi possível salvar a nova ordem das subáreas.');
        if (isCurrent()) {
          this.showOrder(previous, movedIndex(this.index, to, from));
          this.store.dispatch({type: 'subarea', payload: { list: [...previous], position: this.index, local: true }})
        }
      }
    });
  }

  private showOrder(subareas: Array<Subarea>, index: number): void {
    this.subareas = subareas;
    this.index = index;
    this.subarea = subareas[index];
    this.selectedSubarea = this.subarea;
  }

  enviarSubarea(index?: number): void {
    const value = (index == undefined) ? this.subareas.indexOf(this.selectedSubarea) : index;
    this.store.dispatch({type: 'subarea', payload: { list: [...this.subareas], position: value, local: true }})
    this.index = value;
  }
}
