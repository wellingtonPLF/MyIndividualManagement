import {Component, ElementRef, NgZone, OnInit, ViewChild } from '@angular/core';
import {Janela} from "../../shared/model/janela";
import {Atividade} from "../../shared/model/atividade";
import {EditDialogComponent} from "../edit-dialog/edit-dialog.component";
import {MatDialog} from "@angular/material/dialog";
import {JanelaService} from "../../shared/service/janela.service";
import {TemplateService} from "../../shared/service/template.service";
import {AtividadeService} from "../../shared/service/atividade.service";
import {JanelaFactory} from "../../shared/factoryDirectory/janelaFactory";
import {OrdemDependency} from "../../shared/solid/ordemDependency";
import {IndisponivelComponent} from "../indisponivel/indisponivel.component";
import {RemovalScreenDialogComponent} from "../removal-screen-dialog/removal-screen-dialog.component";
import {TemplatesComponent} from "../templates/templates.component";
import {SubareaTemplateComponent} from "../subarea-template/subarea-template.component";
import {DialogComponent} from "../../dialogs/dialog/dialog.component";

import { Store } from '@ngrx/store';
import { Observable, Subscription, of } from 'rxjs';
import { DataService } from 'src/app/shared/service/data.service';
import { RegistryStore } from 'src/app/shared/ngRx/registryStore';
import { Subarea } from 'src/app/shared/model/subarea';
import { trackByEntity } from 'src/app/shared/utils/track-by';
import { movedIndex, reorder } from 'src/app/shared/utils/reorder';
import { MensagemService } from 'src/app/shared/service/mensagem.service';

// Sizes of the tab bar (see the scss): its padding + the "+" button, the gap, and the "more" select.
const BAR = 48;
const GAP = 6;
const MORE = 130;

/** How many tabs fit in `available`, leaving room for the "more" select when some do not. */
export function countVisibleTabs(widths: Array<number>, available: number): number {
  const total = widths.reduce((sum, width) => sum + width + GAP, BAR);
  if (total <= available) {
    return widths.length;
  }
  let room = available - BAR - MORE - GAP;
  const firstHidden = widths.findIndex(width => (room -= width + GAP) < 0);
  return firstHidden < 0 ? widths.length - 1 : firstHidden;
}

@Component({
  selector: 'app-workspace',
  templateUrl: './workspace.component.html',
  styleUrls: ['./workspace.component.scss']
})
export class WorkspaceComponent implements OnInit  {
  index!: number;
  atividade!: Atividade;
  
  windows!: Array<Janela>;
  window$!: Observable<any>;
  windows_limit: number = 20;
  windowSubscription!: Subscription;
  private activityRequest?: Subscription;
  readonly trackByEntity = trackByEntity;

  window!: Janela;
  subarea!: Subarea;

  enable: boolean = true;

  savingOrder = false;
  readonly dragDelay = { touch: 200, mouse: 0 };

  // The windows after this one are listed in the "more" select.
  visibleTabs: number = Infinity;
  private measured?: HTMLElement;
  private resize?: ResizeObserver;

  @ViewChild('measure') set measure(ref: ElementRef<HTMLElement> | undefined) {
    const row = ref?.nativeElement;
    if (row === this.measured) {
      return;
    }
    this.measured = row;
    this.resize?.disconnect();
    if (row != undefined) {
      const wrap = row.closest('.tabs-wrap')!;
      this.resize = new ResizeObserver(() => {
        const widths = Array.from(row.children).map(tab => tab.getBoundingClientRect().width);
        const visible = countVisibleTabs(widths, wrap.clientWidth);
        if (visible != this.visibleTabs) {
          this.zone.run(() => this.visibleTabs = visible);
        }
      });
      // The row changes with the names, the number of windows and the font.
      this.resize.observe(wrap);
      this.resize.observe(row);
    }
  }
  
  constructor(private dialog: MatDialog, private janelaService: JanelaService,  
    private store: Store<any>, 
    private registry: RegistryStore, private dataService: DataService, 
    private templateService: TemplateService, private atividadeService: AtividadeService, private zone: NgZone,
    private mensagem: MensagemService) {
    this.window$ = this.store.select('windowReducer');
  }

  ngOnInit(): void {
    this.index = 0;
    if (window.location.pathname == "/experience") {
      this.enable = false;
    }

    this.windowSubscription = this.window$.subscribe(
      it => {
        let selectedChild: number | undefined;
        if (it.elementRemoved) {
          selectedChild = it.elementRemoved.value == "subarea" ? it.elementRemoved.position : undefined
        }
        if (!it.local) {
          this.atividade = {...it.parent};
          if (it.list.length != 0) {
            this.index = it.position
            // Cancel the previous request: with fast clicks an older response could arrive last
            // and overwrite the screen with the wrong activity.
            this.activityRequest?.unsubscribe();
            this.activityRequest = this.atividadeService.pesquisarPorId(it.parent.idatividade).subscribe({
              next: result => {
                this.applyWindows(OrdemDependency.ordenar(result.janelas), it.position, selectedChild, true);
              },
              error: (_) => {
                this.applyWindows(OrdemDependency.ordenar([...it.list]), it.position, selectedChild);
              }
            })
          }
        }
        else if (this.windows && this.index != it.position && this.windows[it.position]) {
          // Another window was selected: its subareas start from the first one.
          this.window = this.windows[it.position];
          this.store.dispatch({type: 'subarea', payload: { position: 0, list: [...this.windows[it.position].subareas], parent: this.windows[it.position] }})
        }
      }
    )
  }

  private applyWindows(windows: Array<Janela>, position: number, selectedChild?: number, fresh: boolean = false): void {
    this.windows = windows;
    if (this.windows.length == 0) {
      return;
    }
    const safePosition = (position != undefined && position < this.windows.length) ? position : 0;
    if (safePosition != position) {
      // The stored position points to a window that no longer exists: fix the store too,
      // RegistryStore.dispatcher() reads it to know where to write.
      this.index = safePosition;
      this.store.dispatch({type: 'window', payload: { list: [...this.windows], position: safePosition, local: true }})
    }
    this.window = this.windows[safePosition];
    this.store.dispatch({type: 'subarea', payload: { position: selectedChild, list: [...this.window.subareas], parent: this.window, fresh }})
  }

  ngOnDestroy(): void {
    if (this.windowSubscription) {
      this.windowSubscription.unsubscribe();
    }
    this.activityRequest?.unsubscribe();
    this.resize?.disconnect();
  }

  addJanela(): void{
    if(this.windows.length < this.windows_limit){
      let window!: Janela;
      const ordem = this.windows[this.windows.length - 1].ordem + 1;

      this.templateService.pesquisarPorId(1).subscribe(
        {
          next: result => {
            window = JanelaFactory.criarJanela(result, ordem);
            window.nome = '. . .';
            window.atividade = this.atividade;
            this.janelaService.inserir(window).subscribe(
              async it => {
                this.windows.push(it)
                // Also in the store: edits inside of the new window are written there.
                await this.registry.dispatcher('window', [...this.windows]);
              }
            )
          },
          error: (_) => {
            this.dataService.getData('null_object', 'first_template').subscribe(
              async it => {
                window = JanelaFactory.criarJanela(it, ordem);
                window.nome = '. . .';
                this.windows.push({...window})
                this.atividade.janelas = [...this.windows];
                await this.registry.dispatcher('window', [...this.windows]);
              }
            )
          }
        }
      )
    }
  }

  editarJanela(index: number): void {
    const window = this.windows[index];
    let dialogRef = this.dialog.open(EditDialogComponent, {
      data:{
          type: ("janela"),
          datakey: ((window.idjanela? window.idjanela : window.ordem).toString()),
          key: this.atividade
      }
    });

    dialogRef.componentInstance.submitClicked.subscribe(
      {
        next: async (result: any) => {
          this.windows.splice(index, 1, result)
          await this.registry.dispatcher('window', [...this.windows]);
        },
        error: (_: any) => {
          console.log("ERROR EDIT WINDOW!")
        }
      }
    );
  }

  removerJanela(index: number): void {
    if(index != 0){
      let dialogRef = this.dialog.open(RemovalScreenDialogComponent, {
      data: { title: `Excluir a janela "${this.windows[index].nome}"?`, message: 'As subáreas e tarefas dela também serão excluídas. Esta ação não pode ser desfeita.' }
    });
      dialogRef.componentInstance.deleteClick.subscribe(
          _ =>{
            const id = this.windows[index].idjanela;
            const remove = async () => {
              if (index <= this.index) {
                // The selected one was removed or moves one position to the left.
                this.index -= 1;
              }
              this.windows.splice(index, 1);
              this.window = this.windows[this.index];
              await this.registry.dispatcher('window', [...this.windows], this.index);
            };
            this.janelaService.remover(id).subscribe({
              next: remove,
              // Without an account the window only exists here.
              error: _ => id ? this.mensagem.error('Não foi possível excluir a janela.') : remove()
            })
        }
      );
    }
  }

  moverJanela(from: number, to: number): void {
    if (this.savingOrder || from == to || to < 0 || to >= this.windows.length) {
      return;
    }
    const previous = this.windows;
    const activity = this.atividade.idatividade;
    const reordered = reorder(previous, from, to);
    this.windows = reordered;
    this.index = movedIndex(this.index, from, to);

    const ids = reordered.map(window => window.idjanela);
    // Without an account the windows have no id and only exist in the store.
    const save$: Observable<any> = ids.every(id => !!id) ? this.janelaService.reordenar(ids) : of(null);
    // Another activity may have been opened meanwhile.
    const isCurrent = () => this.windows === reordered && this.atividade.idatividade == activity;
    this.savingOrder = true;
    save$.subscribe({
      next: async () => {
        this.savingOrder = false;
        if (isCurrent()) {
          await this.registry.dispatcher('window', [...reordered], this.index);
        }
      },
      error: () => {
        this.savingOrder = false;
        this.mensagem.error('Não foi possível salvar a nova ordem das janelas.');
        if (isCurrent()) {
          this.windows = previous;
          this.index = movedIndex(this.index, to, from);
          this.store.dispatch({type: 'window', payload: { list: [...previous], position: this.index, local: true }})
        }
      }
    });
  }

  enviarJanelas(index: number): void {
    this.window = this.windows[index];
    this.store.dispatch({type: 'window', payload: { list: [...this.windows], position: index, local: true }})
    this.index = index;
  }

  throwSubarea(subarea: Subarea): void{
    this.subarea = subarea;
  }

  // ------------------------------------------------------------------------------------------------------------

  openChangeSubarea(): void{
    const dialogRef = this.dialog.open(SubareaTemplateComponent, {
      panelClass: 'dialogPadding',
      data: this.windows[this.index]
    });
    dialogRef.componentInstance.changed.subscribe(async changed => {
      this.windows = this.windows.map(window => window.idjanela != this.windows[this.index].idjanela ? window : {
        ...window,
        subareas: window.subareas.map(subarea => subarea.idsubarea != changed.idsubarea ? subarea :
          {...subarea, estilo: changed.estilo, tipo: changed.tipo})
      });
      await this.registry.dispatcher('window', [...this.windows]);
    });
  }

  openTemplates(): void {
    let dialogRef = this.dialog.open(TemplatesComponent, {
      panelClass: ['dialogPadding','dialogTemplate'],
      data: this.atividade
    });

    dialogRef.componentInstance.changeEmitter.subscribe(
      result => {
        for (let i = 0; i < this.windows.length; i++){
          if (this.windows[i].idjanela == result.idjanela){
            this.windows.splice(i, 1, result)
            this.store.dispatch({type: 'window', payload: { list: [...this.windows], position: this.index }})
          }
        }
      }
    );
  }

  openInfo(): void{
    this.dialog.open(DialogComponent, {
      data: this.window,
      panelClass: 'dialogPadding'
    });
  }

  async openVisualStudio(): Promise<void>{
    //var child_process = require('child_process');
    //child_process.exec("start cmd.exe /K cd..");
    this.dialog.open(IndisponivelComponent)
  }
}
