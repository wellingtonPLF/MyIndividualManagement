import {Component, Inject, OnInit} from '@angular/core';
import {MAT_DIALOG_DATA} from "@angular/material/dialog";
import {switchMap} from "rxjs";
import {Classe} from "../../shared/model/classe";
import {ClasseService} from "../../shared/service/classe.service";
import {SAVE_LABELS, SaveState} from "../../shared/utils/save-state";

@Component({
  selector: 'app-classe-info',
  templateUrl: './classe-info.component.html',
  styleUrls: ['./classe-info.component.scss']
})
export class ClasseInfoComponent implements OnInit {
  timeout: any = null;
  classe?: Classe;
  loadError = false;
  saveState?: SaveState;
  readonly SAVE_LABELS = SAVE_LABELS;
  readonly fields: Array<{ key: 'info' | 'porque' | 'oque' | 'quando' | 'como', label: string }> = [
    { key: 'info', label: 'Informações' },
    { key: 'porque', label: 'Por quê?' },
    { key: 'oque', label: 'O quê?' },
    { key: 'quando', label: 'Quando?' },
    { key: 'como', label: 'Como?' }
  ];

  constructor(@Inject(MAT_DIALOG_DATA) public data: any, private classeService: ClasseService) { }

  ngOnInit(): void {
    this.classeService.pesquisarPorId(this.data.datakey).subscribe({
      next: it => this.classe = it,
      error: _ => this.loadError = true
    })
  }

  /** Not cancelled when the dialog closes: what was just typed is still saved. */
  changed(): void {
    clearTimeout(this.timeout);
    this.saveState = 'saving';
    this.timeout = setTimeout(() => this.save(), 500);
  }

  private save(): void {
    this.classeService.pesquisarOcupacaoPorIdClasse(this.data.datakey).pipe(
      switchMap(ocupacao => this.classeService.atualizar({...this.classe!, ocupacao}))
    ).subscribe({
      next: _ => this.saveState = 'saved',
      error: _ => this.saveState = 'error'
    })
  }
}
