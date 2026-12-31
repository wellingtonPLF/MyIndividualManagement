import {Component, EventEmitter, Inject, OnInit, Output} from '@angular/core';
import {MAT_DIALOG_DATA} from "@angular/material/dialog";
import {Classe} from "../../shared/model/classe";
import {ClasseService} from "../../shared/service/classe.service";
import {Janela} from "../../shared/model/janela";
import {I_info} from "../../shared/interfaces/I_info";
import {JanelaService} from "../../shared/service/janela.service";
import { SAVE_LABELS, SaveState } from 'src/app/shared/utils/save-state';
import { switchMap } from 'rxjs';
import { RegistryStore } from 'src/app/shared/ngRx/registryStore';

@Component({
  selector: 'app-dialog',
  templateUrl: './dialog.component.html',
  styleUrls: ['./dialog.component.scss']
})
export class DialogComponent implements OnInit {
  timeout: any = null;
  objeto!: I_info;
  classe!: Classe;
  janela!: Janela;
  loadError = false;
  saveState?: SaveState;
  readonly SAVE_LABELS = SAVE_LABELS;
  @Output() submitClicked = new EventEmitter<any>();

  constructor(@Inject(MAT_DIALOG_DATA) public data: any, private janelaService: JanelaService, private registry: RegistryStore,
              private classeService: ClasseService) { }

  ngOnInit(): void {
    if(this.data.objectType == 'Classe'){
      this.classeService.pesquisarPorId(this.data.idclasse).subscribe(
        {
          next: async it => {
          this.classe = it
          this.objeto = it
        },
        error: async _ => {
          this.classe = { ...this.data }
          this.objeto = { ...this.data }
        }
      })
    }
    else if (this.data.objectType == 'Janela'){
      this.janelaService.pesquisarPorId(this.data.idjanela).subscribe({
        next: it => {
          this.janela = it
          this.objeto = it
        },
        error: _ => this.loadError = true
      })
    }
  }

  /** Not cancelled when the dialog closes: what was just typed is still saved. */
  changed(value: string): void {
    clearTimeout(this.timeout);
    this.saveState = 'saving';
    this.timeout = setTimeout(() => this.save(value), 500);
  }

  private save(value: string): void {
    const saved = () => { this.saveState = 'saved' };
    const failed = () => { this.saveState = 'error' };
    if(this.data.objectType == 'Classe') {
      this.classeService.pesquisarOcupacaoPorIdClasse(this.data.idclasse).subscribe({
        next: it => {
          this.classe.info = value;
          this.classe.ocupacao = it;
          this.classeService.atualizar(this.classe).subscribe({ next: saved, error: failed })
        },
        // Without an account the class only exists in the store.
        error: _ => {
          this.submitClicked.emit({ ...this.classe, info: value });
          saved();
        }
      })
    }
    else if (this.data.objectType == 'Janela'){
      this.janelaService.pesquisarAtividadeByIdJanela(this.data.idjanela).pipe(
        switchMap(atividade => this.janelaService.pesquisarTemplateByIdJanela(this.data.idjanela).pipe(
          switchMap(template => {
            this.janela.info = value;
            this.janela.template = template;
            this.janela.atividade = atividade;
            return this.janelaService.atualizar(this.janela);
          })
        ))
      ).subscribe({ next: saved, error: failed })
    }
  }
}
