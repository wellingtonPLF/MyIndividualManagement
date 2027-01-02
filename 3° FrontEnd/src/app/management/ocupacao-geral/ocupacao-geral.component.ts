import {Component, ElementRef, HostListener, Input, OnDestroy, OnInit, ViewChild} from '@angular/core';
import {Subarea} from "../../shared/model/subarea";
import {Classe} from "../../shared/model/classe";
import {ClasseService} from "../../shared/service/classe.service";
import {ClasseFactory} from "../../shared/factoryDirectory/classeFactory";
import {ClasseInfoComponent} from "../classe-info/classe-info.component";
import {Ocupacao} from "../../shared/model/ocupacao";
import {OcupacaoService} from "../../shared/service/ocupacao.service";
import {TemplateService} from "../../shared/service/template.service";
import {SubareaService} from "../../shared/service/subarea.service";
import {OcupacaoFactory} from "../../shared/factoryDirectory/ocupacaoFactory";
import {OrdemDependency} from "../../shared/solid/ordemDependency";
import {RemovalScreenDialogComponent} from "../removal-screen-dialog/removal-screen-dialog.component";
import {MatDialog} from "@angular/material/dialog";
import { FuncShareService } from 'src/app/shared/utils/func-share.service';
import { ScreenWidthSize } from 'src/app/shared/enum/screenWidthSize';
import { Store } from '@ngrx/store';
import { Observable, Subject, Subscription, takeUntil } from 'rxjs';
import { MensagemService } from 'src/app/shared/service/mensagem.service';
import { trackByEntity } from 'src/app/shared/utils/track-by';
import { RegistryStore } from 'src/app/shared/ngRx/registryStore';
import { DataService } from 'src/app/shared/service/data.service';

@Component({
  selector: 'app-ocupacao-geral',
  templateUrl: './ocupacao-geral.component.html',
  styleUrls: ['./ocupacao-geral.component.scss']
})
export class OcupacaoGeralComponent implements OnInit, OnDestroy {
  show: number | undefined = 0;
  subarea!: Subarea
  
  ocupacoes!: Array<Ocupacao>;
  ocupation$!:Observable<any>;
  ocupations_limit: number = 7;
  ocupationSubscription!: Subscription;
  private ocupationRequest?: Subscription;
  private destroy$ = new Subject<void>();
  readonly trackByEntity = trackByEntity;

  // Difficulty lanes shown for each class (constant arrays: safe to bind in the template).
  private static readonly CASUAL_LANES = ['easy', 'medium', 'hard'];
  private static readonly PROJECT_LANES = ['extreme'];
  get lanes(): Array<string> {
    return this.subarea?.tipo == 'projeto' ? OcupacaoGeralComponent.PROJECT_LANES : OcupacaoGeralComponent.CASUAL_LANES;
  }

  private lastSubareaKey?: string;
  // Open class of each occupation, one at a time (null: all collapsed; missing: the first one).
  private openClasse: { [ocupacao: string]: string | null } = {};
  private classeTimeout: any = null;
  logicExecuted = false;
  leftSide = false;
  timeout: any = null;
  qntItens: number = 2;
  variable$!: Observable<any>;

  @ViewChild('myDiv', { static: false }) myDiv!: ElementRef;

  constructor(private ocupacaoService: OcupacaoService, private dialog: MatDialog, 
      private fshare: FuncShareService, private registry: RegistryStore,
      private templateService: TemplateService, private subareaService: SubareaService, 
      private classeService: ClasseService, private dataService: DataService, private store: Store<any>, private mensagem: MensagemService) {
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

  ngDoCheck() {
    if (!this.logicExecuted) {
      if (this.myDiv) {
        this.calcQntItens(this.leftSide)
        this.logicExecuted = true;
      }
    }
  }

  ngOnInit(): void {
    this.variable$.pipe(takeUntil(this.destroy$)).subscribe(
      it => {
        this.leftSide = it
      }
    )
    if (window.innerWidth < 582) {
      this.leftSide = true
    }
    // ------------------------------------------------------------------------------------------------------------

    this.ocupationSubscription = this.ocupation$.subscribe(
      it => {
        if (!it.local) {
          this.subarea = {...it.parent};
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
    // carousels (RegistryStore.dispatcher) are written into another occupation.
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
    clearTimeout(this.classeTimeout);
    this.destroy$.next();
    this.destroy$.complete();
  }

  addOcupacao(): void{
    if(this.ocupacoes.length < this.ocupations_limit) {
      let ocupation!: Ocupacao;
      const ordem = this.ocupacoes[this.ocupacoes.length - 1].ordem + 1;

      this.templateService.pesquisarPorId(1).subscribe(
        {
          next: result => {
          ocupation = OcupacaoFactory.criarOcupacao(result.janela_c.subareas[0], ordem);
          ocupation.nome = "New";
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
        field.value = this.ocupacoes[i].nome;
      }
      this.executeListing(field.value, i);
    }
    else {
      this.timeout = setTimeout(() => this.executeListing(field.value, i), 1500);
    }
  }

  private get subareaKey(): string {
    return `${this.subarea?.idsubarea}:${this.subarea?.ordem}`;
  }

  private executeListing(value: string, index: number) {
    if(value != '' && value != this.ocupacoes[index].nome){
      const ocupation = {...this.ocupacoes[index]}
      ocupation.nome = value
      ocupation.subarea = {...this.subarea};
      const subareaKey = this.subareaKey;
      const update = async () => {
        // Another subarea may have been opened meanwhile: this list is not of that one.
        if (this.destroy$.isStopped || this.subareaKey != subareaKey) {
          return;
        }
        this.ocupacoes.splice(index, 1, {...this.ocupacoes[index], nome: value})
        await this.registry.dispatcher('ocupation', [...this.ocupacoes]);
      };
      this.ocupacaoService.atualizar(ocupation).subscribe({ next: update, error: update })
    }
  }

  removerOcupacao(index: number): void{
    if(index != 0){
      let dialogRef = this.dialog.open(RemovalScreenDialogComponent, {
      data: { title: `Excluir a ocupação "${this.ocupacoes[index].nome}"?`, message: 'As classes e tarefas dela também serão excluídas. Esta ação não pode ser desfeita.' }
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

  // ------------------------------------------------------------------------------------------------------------

  isClasseOpen(ocupacao: Ocupacao, classe: Classe): boolean {
    const open = this.openClasse[trackByEntity(0, ocupacao)];
    return open === undefined ? classe === ocupacao.classes[0] : open === trackByEntity(0, classe);
  }

  toggleClasse(ocupacao: Ocupacao, classe: Classe): void {
    this.openClasse[trackByEntity(0, ocupacao)] = this.isClasseOpen(ocupacao, classe) ? null : trackByEntity(0, classe);
  }

  openTasks(classe: Classe): number {
    const tasks: Array<{ etiqueta: string }> = this.subarea.tipo == 'projeto' ? classe.projeto : classe.casual;
    return (tasks ?? []).filter(task => task.etiqueta != 'success').length;
  }

  /** Keeps every lane (and the occupation itself) with the same version of an edited class. */
  replaceClasse(index: number, classe: Classe): void {
    const key = trackByEntity(0, classe);
    this.setClasses(index, this.ocupacoes[index].classes.map(item => trackByEntity(0, item) == key ? classe : item));
  }

  private setClasses(index: number, classes: Array<Classe>): void {
    this.ocupacoes.splice(index, 1, {...this.ocupacoes[index], classes});
  }

  addClasse(index: number): void {
    const classes = this.ocupacoes[index].classes;
    const ordem = classes.length != 0 ? classes[classes.length - 1].ordem + 1 : 0;

    this.templateService.pesquisarPorId(1).subscribe({
      next: result => {
        const classe = ClasseFactory.criarClasse(result.janela_c.subareas[0].ocupacoes[0], ordem, this.subarea.tipo);
        classe.nome = "New";
        classe.ocupacao = this.ocupacoes[index];
        this.classeService.inserir(classe).subscribe(
          async it => {
            this.setClasses(index, [...this.ocupacoes[index].classes, it]);
            this.openClasse[trackByEntity(0, this.ocupacoes[index])] = trackByEntity(0, it);
            await this.registry.dispatcher('ocupation', [...this.ocupacoes]);
          }
        )
      },
      error: (_) => {}
    })
  }

  saveClasse(event: any, index: number, classe: Classe): void {
    clearTimeout(this.classeTimeout);
    const nome = event.target.value;
    if (nome == '' || nome == classe.nome) {
      if (event.type == 'change') {
        event.target.value = classe.nome;
      }
      return;
    }
    const subareaKey = this.subareaKey;
    const rename = () => {
      if (!this.destroy$.isStopped && this.subareaKey == subareaKey) {
        this.renameClasse(index, classe, nome);
      }
    };
    const save = () => {
      // Load the class again: sending an old copy could overwrite its tasks.
      this.classeService.pesquisarPorId(classe.idclasse).subscribe({
        next: current => {
          this.classeService.pesquisarOcupacaoPorIdClasse(classe.idclasse).subscribe(ocupacao => {
            this.classeService.atualizar({...current, nome, ocupacao}).subscribe(
              _ => rename()
            )
          })
        },
        error: _ => rename()
      })
    };
    if (event.type == 'change') {
      save();
    }
    else {
      this.classeTimeout = setTimeout(save, 1000);
    }
  }

  private async renameClasse(index: number, classe: Classe, nome: string): Promise<void> {
    const key = trackByEntity(0, classe);
    this.setClasses(index, this.ocupacoes[index].classes.map(item => trackByEntity(0, item) == key ? {...item, nome} : item));
    await this.registry.dispatcher('ocupation', [...this.ocupacoes]);
  }

  removerClasse(index: number, classe: Classe): void {
    const dialogRef = this.dialog.open(RemovalScreenDialogComponent, {
      data: { title: `Excluir a classe "${classe.nome}"?`, message: 'As tarefas dela também serão excluídas. Esta ação não pode ser desfeita.' }
    });
    dialogRef.componentInstance.deleteClick.subscribe(_ => {
      this.classeService.remover(classe.idclasse.toString()).subscribe(async _ => {
        const key = trackByEntity(0, classe);
        this.setClasses(index, this.ocupacoes[index].classes.filter(item => trackByEntity(0, item) != key));
        await this.registry.dispatcher('ocupation', [...this.ocupacoes]);
      })
    })
  }

  infoClasse(classe: Classe): void {
    this.dialog.open(ClasseInfoComponent, {
      data: { datakey: classe.idclasse },
    });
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

  showClasse(index: number): void{
    if(this.show == index){
      this.show = undefined;
    }
    else{
      this.store.dispatch({type: 'ocupation', payload: { list: [...this.ocupacoes], position: index, local: true }})
      this.show = index;
    }
  }
}
