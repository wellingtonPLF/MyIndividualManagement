import {Component, HostListener, Input, OnDestroy, OnInit} from '@angular/core';
import {Subarea} from "../../shared/model/subarea";
import {Ocupacao} from "../../shared/model/ocupacao";
import {OcupacaoService} from "../../shared/service/ocupacao.service";
import {MatDialog} from "@angular/material/dialog";
import {TemplateService} from "../../shared/service/template.service";
import {SubareaService} from "../../shared/service/subarea.service";
import {OrdemDependency} from "../../shared/solid/ordemDependency";
import {RemovalScreenDialogComponent} from "../removal-screen-dialog/removal-screen-dialog.component";
import {OcupacaoFactory} from "../../shared/factoryDirectory/ocupacaoFactory";
import {ClasseService} from "../../shared/service/classe.service";
import {EditDialogComponent} from "../edit-dialog/edit-dialog.component";
import {DialogComponent} from "../../dialogs/dialog/dialog.component";
import { ScreenWidthSize } from 'src/app/shared/enum/screenWidthSize';
import { FuncShareService } from 'src/app/shared/utils/func-share.service';
import { Store } from '@ngrx/store';
import { Observable, Subject, Subscription, takeUntil } from 'rxjs';
import { MensagemService } from 'src/app/shared/service/mensagem.service';
import { trackByEntity } from 'src/app/shared/utils/track-by';
import { DataService } from 'src/app/shared/service/data.service';
import { RegistryStore } from 'src/app/shared/ngRx/registryStore';

@Component({
  selector: 'app-ocupacao-nominal',
  templateUrl: './ocupacao-nominal.component.html',
  styleUrls: ['./ocupacao-nominal.component.scss']
})
export class OcupacaoNominalComponent implements OnInit, OnDestroy {
  show: number | undefined = 0;
  subarea!: Subarea;

  ocupacoes!: Array<Ocupacao>;
  ocupation$!:Observable<any>;
  ocupations_limit: number = 7;

  difficult!: string;
  timeout: any = null;
  qntItens: number = 2;
  leftSide = false;
  variable$!: Observable<any>;
  ocupationSubscription!: Subscription;
  private lastSubareaKey?: string;
  private ocupationRequest?: Subscription;
  private destroy$ = new Subject<void>();
  readonly trackByEntity = trackByEntity;
  // Difficulty lanes shown inside an open occupation (constant arrays: safe to bind in the template).
  // The three casual lanes belong to style 1 (ocupacao-geral).
  private static readonly CASUAL_LANES = ['easy'];
  private static readonly PROJECT_LANES = ['extreme'];
  get lanes(): Array<string> {
    return this.subarea?.tipo == 'projeto' ? OcupacaoNominalComponent.PROJECT_LANES : OcupacaoNominalComponent.CASUAL_LANES;
  }

  constructor(private ocupacaoService: OcupacaoService, private registry: RegistryStore,
    private dialog: MatDialog, private classService: ClasseService, private fshare: FuncShareService, private dataService: DataService,
    private templateService: TemplateService, private subareaService: SubareaService, private store: Store<any>, private mensagem: MensagemService) {
    this.ocupation$ = this.store.select('ocupationReducer');
    this.variable$ = this.store.select('leftSideReducer');
    this.fshare.getClickEvent().pipe(takeUntil(this.destroy$)).subscribe(
      it => {
        this.leftSide = it
        if (window.innerWidth < 582) {
          this.leftSide = true
        }
        this.calcQntItens(this.leftSide)
      }
    )
  }

  ngOnInit(): void {
    this.variable$.pipe(takeUntil(this.destroy$)).subscribe(
      it => {
        this.leftSide = it
      }
    )
    this.calcQntItens(this.leftSide)
    if (window.innerWidth < 582) {
      this.leftSide = true
    }
    // ------------------------------------------------------------------------------------------------------------------------------------------------  
    this.ocupationSubscription = this.ocupation$.subscribe(
      it => {
        if (!it.local) {
          this.subarea = {...it.parent};
          if (this.subarea.tipo == "casual"){
            this.difficult = 'easy';
          }
          else if (this.subarea.tipo == "projeto"){
            this.difficult = 'extreme';
          }  
          if (it.list.length != 0) {
            // Cancel the previous request so an older response cannot overwrite a newer subarea.
            this.ocupationRequest?.unsubscribe();
            if (it.fresh) {
              // Already loaded from the server by the level above: skip the extra GET.
              this.applyOcupations(OrdemDependency.ordenar([...it.list]), it.position);
            }
            else {
              this.ocupationRequest = this.subareaService.pesquisarPorId(it.parent.idsubarea).subscribe({
                next: result => {
                  this.applyOcupations(OrdemDependency.ordenar(result.ocupacoes), it.position);
                },
                error: (_) => {
                  this.applyOcupations(OrdemDependency.ordenar([...it.list]), it.position);
                }
              })
            }
          }
        }
      }
    )
  }

  private applyOcupations(ocupacoes: Array<Ocupacao>, position: number): void {
    // Only the first class is shown: it must be the same one that comes first in style 1.
    this.ocupacoes = ocupacoes.map(item => ({...item, classes: OrdemDependency.ordenar(item.classes)}));
    if (this.ocupacoes.length == 0) {
      return;
    }
    // The stored position may belong to the previous subarea, which could have more occupations.
    const safePosition = (position != undefined && position < this.ocupacoes.length) ? position : 0;
    if (safePosition != position) {
      this.store.dispatch({type: 'ocupation', payload: { list: [...this.ocupacoes], position: safePosition, local: true }})
    }
    // The open occupation must be the one the store points to, otherwise edits made in the
    // carousel (RegistryStore.dispatcher) are written into another occupation.
    if (this.lastSubareaKey != this.subareaKey) {
      this.lastSubareaKey = this.subareaKey;
      this.show = safePosition;
    }
    this.store.dispatch({type: 'class', payload: { list: [...this.ocupacoes[safePosition].classes], parent: this.ocupacoes[safePosition] }})
  }

  @HostListener('window:resize')
  onResize(): void {
    this.calcQntItens(this.leftSide)
  }

  ngOnDestroy(): void {
    if (this.ocupationSubscription) {
      this.ocupationSubscription.unsubscribe();
    }
    this.ocupationRequest?.unsubscribe();
    clearTimeout(this.timeout);
    this.destroy$.next();
    this.destroy$.complete();
  }

  addOccupation(): void{
    if(this.ocupacoes.length < this.ocupations_limit){
      let ocupation!: Ocupacao;
      const ordem = this.ocupacoes[this.ocupacoes.length - 1].ordem + 1;

      this.templateService.pesquisarPorId(1).subscribe(
        {
          next: result => {
          ocupation = OcupacaoFactory.criarOcupacao(result.janela_c.subareas[0], ordem);
          ocupation.nome = "Occupation";
          ocupation.subarea = this.subarea;
          this.ocupacaoService.inserir(ocupation).subscribe(
            async it => {
              this.ocupacoes.push(it)
              // Also in the store: edits inside of the new occupation are written there.
              await this.registry.dispatcher('ocupation', [...this.ocupacoes]);
            }
          )
        },
        error: (_) => {
          this.dataService.getData('null_object', 'first_template').subscribe(
            async it => {
              ocupation = OcupacaoFactory.criarOcupacao(it.janela_c.subareas[0], ordem);
              ocupation.nome = 'New';
              this.ocupacoes.push({...ocupation})
              this.subarea.ocupacoes = [...this.ocupacoes];
              await this.registry.dispatcher('ocupation', [...this.ocupacoes]);
            }
          )
        }
      })
    }
  } 

  /** While typing (`input`) it waits; on Enter or when leaving the field (`change`) it saves right away. */
  saveEdit(event: any, i: number) {
    clearTimeout(this.timeout);
    const field = event.target;
    if (event.type == 'change') {
      if (field.value == '') {
        field.value = this.ocupacoes[i].classes[0].nome;
      }
      this.execListing(field.value, i);
    }
    else {
      this.timeout = setTimeout(() => this.execListing(field.value, i), 500);
    }
  }

  execListing(value: string, index: number) {
    if(value != '' && value != this.ocupacoes[index].classes[0].nome){
      const ocupacao = this.ocupacoes[index];
      const subareaKey = this.subareaKey;
      // Another subarea may have been opened meanwhile: this list is not of that one.
      const isCurrent = () => !this.destroy$.isStopped && this.subareaKey == subareaKey;
      this.classService.pesquisarPorId(ocupacao.classes[0].idclasse).subscribe(
        {
          next: it => {
          it.ocupacao = ocupacao;
          it.nome = value;
          this.classService.atualizar(it).subscribe(
            _ => {
              if (isCurrent()) {
                this.replaceClasse(index, {...this.ocupacoes[index].classes[0], nome: value});
              }
            }
          )
        },
        error: async _ => {
          if (isCurrent()) {
            this.replaceClasse(index, {...this.ocupacoes[index].classes[0], nome: value});
            await this.registry.dispatcher('ocupation', [...this.ocupacoes]);
          }
        }
      })
    }
  }

  /** Keeps the occupation with the same version of the class edited in its carousel. */
  replaceClasse(index: number, classe: any): void {
    const [, ...others] = this.ocupacoes[index].classes;
    this.ocupacoes.splice(index, 1, {...this.ocupacoes[index], classes: [classe, ...others]});
  }

  removerOccupation(index: number): void{
    if(index != 0){
      let dialogRef = this.dialog.open(RemovalScreenDialogComponent, {
      data: { title: `Excluir a ocupação "${this.ocupacoes[index].classes[0]?.nome}"?`, message: 'As tarefas dela também serão excluídas. Esta ação não pode ser desfeita.' }
    });
      dialogRef.componentInstance.deleteClick.subscribe(
        _ =>{
          const id = this.ocupacoes[index].idocupacao;
          const remove = async () => {
            this.ocupacoes.splice(index, 1);
            if (this.show != undefined && index <= this.show) {
              // The open one was removed or moves one position up; the store must point to the same one.
              this.show -= 1;
              this.store.dispatch({type: 'ocupation', payload: { list: [...this.ocupacoes], position: this.show, local: true }})
            }
            await this.registry.dispatcher('ocupation', [...this.ocupacoes]);
          };
          this.ocupacaoService.remover(id).subscribe({
            next: remove,
            // Without an account the occupation only exists here.
            error: _ => id ? this.mensagem.error('Não foi possível excluir a ocupação.') : remove()
          })
        })
    }
  }
  

  showClasse(index: number): void{
    if(this.show == index){
      this.show = undefined;
    }
    else{
      this.store.dispatch({type: 'ocupation', payload: { list: [...this.ocupacoes], position: index, local: true }})
      this.show = index;
    }
  }

  // ------------------------------------------------------------------------------------------------------------------------------------------------

  private get subareaKey(): string {
    return `${this.subarea?.idsubarea}:${this.subarea?.ordem}`;
  }

  calcQntItens(value: boolean): void {
    const windowWidth = (window.innerWidth >= ScreenWidthSize.maxWidth) ? ScreenWidthSize.maxWidth : window.innerWidth
    const leftSide = (value)? 0 : ScreenWidthSize.leftSlideWitdh
    const paddingWorkSpace = 20
    const borderRight = 3
    const result = leftSide + borderRight + (paddingWorkSpace * 2)

    let ocupationWidth = windowWidth - result

    let calc = Math.floor((ocupationWidth - 80) / 135)
    if (ocupationWidth > 350) {
      this.qntItens = calc
    }
    else {
      this.qntItens = 2
    }
  }

  getInfo(index: number): void{
    const dialogRef = this.dialog.open(DialogComponent, {
      data: this.ocupacoes[index].classes[0],
      panelClass: 'dialogPadding'
    });

    dialogRef.componentInstance.submitClicked.subscribe(
      async result => {
        const ocupations = JSON.parse(JSON.stringify(this.ocupacoes));
        ocupations[index].classes.splice(0, 1, result);
        await this.registry.dispatcher('ocupation', [...ocupations]);
      }
    );
  }
}
