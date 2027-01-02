import {Component, EventEmitter, Input, Output, OnInit, SimpleChanges} from '@angular/core';
import {Atividade} from "../../shared/model/atividade";
import {AtividadeService} from "../../shared/service/atividade.service";
import {EditDialogComponent} from "../edit-dialog/edit-dialog.component";
import {MatDialog} from "@angular/material/dialog";
import {Usuario} from "../../shared/model/usuario";
import {TemplateService} from "../../shared/service/template.service";
import {AtividadeFactory} from "../../shared/factoryDirectory/atividadeFactory";
import {OrdemDependency} from "../../shared/solid/ordemDependency";
import {RemovalScreenDialogComponent} from "../removal-screen-dialog/removal-screen-dialog.component";
import { DataService } from 'src/app/shared/service/data.service';
import { Store } from '@ngrx/store';
import { RegistryStore } from 'src/app/shared/ngRx/registryStore';
import { Observable, Subscription } from 'rxjs';
import { MensagemService } from 'src/app/shared/service/mensagem.service';
import { trackByEntity } from 'src/app/shared/utils/track-by';

@Component({
  selector: 'app-atividade',
  templateUrl: './atividade.component.html',
  styleUrls: ['./atividade.component.scss']
})
export class AtividadeComponent implements OnInit {
  //Index usado para saber em qual parte da lista vc se encontra;
  index!: number;
  @Input() usuario!: Usuario;

  atividades!:  Array<Atividade>;
  activity$!: Observable<any>;
  activity_limit: number = 10;
  atividadeSubscription!: Subscription;
  readonly trackByEntity = trackByEntity;

  constructor(private dataService: DataService, private templateService: TemplateService, private store: Store<any>,
    private atividadeService: AtividadeService, public dialog: MatDialog, private mensagem: MensagemService) {
      this.activity$ = this.store.select('activityReducer');
  }

  ngOnInit(): void {
    this.index = 0;
    this.atividadeSubscription = this.activity$.subscribe(
      it => {
        let selectedChild: number | undefined;
        if (it.elementRemoved) {
          selectedChild = it.elementRemoved.value == "window" ? it.elementRemoved.position : undefined
        }
        this.atividades = OrdemDependency.ordenar([...it.list])
        if (this.atividades.length == 0) {
          return;
        }
        const position = (it.position != undefined && it.position < this.atividades.length) ? it.position : 0;
        // When the selected activity changes, the window selected in the previous one is meaningless
        // (and may not even exist in the new one), so start from its first window.
        const activityChanged = this.index != position;
        this.index = position;
        const windowPosition = selectedChild != undefined ? selectedChild : (activityChanged ? 0 : undefined);
        this.store.dispatch({type: 'window', payload: { position: windowPosition, elementRemoved: selectedChild != undefined ? undefined: it.elementRemoved, list: [...this.atividades[position].janelas], parent: this.atividades[position]}})
      }
    )
  }

  ngOnDestroy(): void {
    // Always release the store subscription; keeping it alive after leaving the screen made
    // every new instance add one more listener that dispatched 'window' again.
    if (this.atividadeSubscription) {
      this.atividadeSubscription.unsubscribe();
    }
  }

  addAtividade(): void{
    if(this.atividades.length < this.activity_limit) {
      let atv!: Atividade;
      const ordem = this.atividades[this.atividades.length - 1].ordem + 1;

      this.templateService.pesquisarPorId(1).subscribe(
        {
          next: (data) => {
            atv = AtividadeFactory.criarAtividade(data, ordem);
            atv.nome = "New";
            atv.usuario = this.usuario;
            this.atividadeService.inserir(atv).subscribe(
              it => {
                this.atividades.push(it)
                // Also in the store: the next edit rebuilds this list from it.
                this.store.dispatch({type: 'activity', payload: { list: [...this.atividades], local: true }})
              }
            )
          },
          error: (_) => {
            this.dataService.getData('null_object', 'first_template').subscribe(
              it => {
                atv = AtividadeFactory.criarAtividade(it, ordem);
                atv.nome = "New";
                this.atividades.push({...atv})
                this.usuario.atividades = [...this.atividades];
                this.store.dispatch({type: 'activity', payload: { list: [...this.atividades], local: true }})
              }
            )
          }
        }
      )
    }
  }

  atualizarNome(index: number): void{
    const activity = this.atividades[index];
    let dialogRef = this.dialog.open(EditDialogComponent, {
      data:{
          type: ("atividade"),
          datakey: (activity.idatividade ? activity.idatividade: activity.ordem).toString(),
          key: this.usuario
      }
    });

    dialogRef.componentInstance.submitClicked.subscribe(
      {
        next: (result: any) => {
          this.atividades.splice(index, 1, result)
          this.store.dispatch({type: 'activity', payload: { list: [...this.atividades], local: true }})
        },
        error: (_: any) => {
          console.log("ERROR SUBMIT HERE")
        }
      }
    );
  }

  removerAtividade(index: number): void{
    if(index != 0){
      let dialogRef = this.dialog.open(RemovalScreenDialogComponent, {
      data: { title: `Excluir a atividade "${this.atividades[index].nome}"?`, message: 'As janelas e tarefas dela também serão excluídas. Esta ação não pode ser desfeita.' }
    });

      dialogRef.componentInstance.deleteClick.subscribe(
        _ => {
          const id = this.atividades[index].idatividade;
          const remove = () => {
            if (index <= this.index) {
              // The selected one was removed or moves one position up.
              this.index -= 1;
            }
            this.atividades.splice(index, 1)
            this.store.dispatch({type: 'activity', payload: { position: this.index, list: [...this.atividades] }})
          };
          this.atividadeService.remover(id).subscribe({
            next: remove,
            // Without an account the activity only exists here.
            error: _ => id ? this.mensagem.error('Não foi possível excluir a atividade.') : remove()
          })
        }
      );
    }
  }

  enviarAtividades(index: number): void{
    this.store.dispatch({type: 'activity', payload: { list: [...this.atividades], position: index, local: true}})
  }
}
