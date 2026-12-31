import {Component, EventEmitter, Inject, OnInit, Output} from '@angular/core';
import {MAT_DIALOG_DATA} from "@angular/material/dialog";
import {Subarea} from "../../shared/model/subarea";
import {Janela} from "../../shared/model/janela";
import {JanelaService} from "../../shared/service/janela.service";
import {SubareaService} from "../../shared/service/subarea.service";
import {MensagemService} from "../../shared/service/mensagem.service";
import {OrdemDependency} from "../../shared/solid/ordemDependency";

/** Style (1: classes with lanes, 2: a single list) and type (casual / projeto) of each subarea. */
@Component({
  selector: 'app-subarea-template',
  templateUrl: './subarea-template.component.html',
  styleUrls: ['./subarea-template.component.scss']
})
export class SubareaTemplateComponent implements OnInit {
  subareas?: Array<Subarea>;
  loadError = false;
  // Subarea being saved.
  saving?: number;
  // As many as fit in the dialog without scrolling.
  readonly fit = SubareaTemplateComponent.fitting(window.innerWidth, window.innerHeight);
  readonly sizes = [...new Set([this.fit, 5, 10])];
  size = this.fit;
  page = 1;
  // Keeps the dialog (and the page buttons) in place when the last page is shorter.
  listHeight = 0;
  @Output() changed = new EventEmitter<Subarea>();

  constructor(private janelaService: JanelaService, private subareaService: SubareaService,
              private mensagem: MensagemService, @Inject(MAT_DIALOG_DATA) public data: Janela) { }

  ngOnInit(): void {
    this.janelaService.pesquisarPorId(this.data.idjanela).subscribe({
      // Style 3 only comes from the "Do List" template.
      next: it => this.subareas = OrdemDependency.ordenar(it.subareas).filter(item => item.estilo != 3),
      error: _ => this.loadError = true
    })
  }

  static fitting(width: number, height: number): number {
    const available = Math.min(600, height - 24) - 130;
    return Math.min(3, Math.max(1, Math.floor(available / (width < 560 ? 230 : 156))));
  }

  get total(): number {
    return this.subareas?.length ?? 0;
  }

  get start(): number {
    return (this.page - 1) * this.size;
  }

  get end(): number {
    return Math.min(this.start + this.size, this.total);
  }

  get lastPage(): number {
    return Math.max(1, Math.ceil(this.total / this.size));
  }

  /** At most 3 page numbers, around the current one. */
  get pages(): Array<number> {
    const first = Math.max(1, Math.min(this.page - 1, this.lastPage - 2));
    return [first, first + 1, first + 2].filter(page => page <= this.lastPage);
  }

  goTo(page: number, height: number): void {
    this.listHeight = Math.max(this.listHeight, height);
    this.page = page;
  }

  /** Stays on the page that has the first subarea being shown. */
  resize(size: number): void {
    this.page = Math.floor(this.start / size) + 1;
    this.size = size;
    this.listHeight = 0;
  }

  /** For now projects only have the simple style (2): choosing the type also changes the style. */
  change(subarea: Subarea, estilo: number, tipo: string): void {
    if (this.saving != undefined || (subarea.estilo == estilo && subarea.tipo == tipo)) {
      return;
    }
    this.saving = subarea.idsubarea;
    this.subareaService.atualizarEstilo(subarea.idsubarea, estilo, tipo).subscribe({
      next: () => {
        this.saving = undefined;
        subarea.estilo = estilo;
        subarea.tipo = tipo;
        this.changed.emit(subarea);
      },
      error: () => {
        this.saving = undefined;
        this.mensagem.error('Não foi possível mudar o estilo da subárea.');
      }
    })
  }

  /** Open tasks that exist but do not appear with the current style and type. */
  hiddenTasks(subarea: Subarea): number {
    const isOpen = (task: any) => task.etiqueta != 'success';
    let hidden = 0;
    for (const ocupacao of subarea.ocupacoes ?? []) {
      OrdemDependency.ordenar(ocupacao.classes).forEach((classe, i) => {
        const casual = (classe.casual ?? []).filter(isOpen);
        const projeto = (classe.projeto ?? []).filter(isOpen);
        const shown = subarea.estilo == 2 && i != 0 ? []
          : subarea.tipo == 'projeto' ? projeto
          : subarea.estilo == 2 ? casual.filter(task => task.dificuldade == 'easy') : casual;
        hidden += casual.length + projeto.length - shown.length;
      });
    }
    return hidden;
  }
}
