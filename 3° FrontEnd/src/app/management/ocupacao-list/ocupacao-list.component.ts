import {Component, ElementRef, Input, OnDestroy, OnInit, ViewChild} from '@angular/core';
import {Subarea} from "../../shared/model/subarea";
import {Ocupacao} from "../../shared/model/ocupacao";
import {OcupacaoService} from "../../shared/service/ocupacao.service";
import {MatDialog} from "@angular/material/dialog";
import {ClasseService} from "../../shared/service/classe.service";
import {TemplateService} from "../../shared/service/template.service";
import {SubareaService} from "../../shared/service/subarea.service";
import {OrdemDependency} from "../../shared/solid/ordemDependency";
import {RemovalScreenDialogComponent} from "../removal-screen-dialog/removal-screen-dialog.component";
import {TaskService} from "../../shared/service/task.service";
import {SessionStorageService} from "../../shared/service/session-storage.service";
import {LocalStorageService} from "../../shared/service/local-storage.service";
import {CasualService} from "../../shared/service/casual.service";
import {ProjetoService} from "../../shared/service/projeto.service";
import {Observable, Subject, Subscription, EMPTY, catchError, combineLatest, distinctUntilChanged, startWith, filter, forkJoin, map, merge, switchMap, takeUntil} from "rxjs";
import { trackByEntity } from 'src/app/shared/utils/track-by';
import {Casual} from "../../shared/model/casual";
import { ScreenWidthSize } from 'src/app/shared/enum/screenWidthSize';
import { FuncShareService } from 'src/app/shared/utils/func-share.service';
import { Store } from '@ngrx/store';

@Component({
  selector: 'app-ocupacao-list',
  templateUrl: './ocupacao-list.component.html',
  styleUrls: ['./ocupacao-list.component.scss']
})
export class OcupacaoListComponent implements OnInit, OnDestroy {
  show: number | undefined = 0;
  @Input() subarea!: Subarea;
  ocupacoes!: Array<Ocupacao>;
  lista: Array<any> = [];
  timeout: any = null;

  qntItens: number = 2;
  logicExecuted = false;
  leftSide = false;

  variable$!: Observable<any>;
  user$!: Observable<any>;
  userSubscription!: Subscription;
  private subareaRequest?: Subscription;
  private destroy$ = new Subject<void>();
  private reload$ = new Subject<void>();
  private dailyResetFor?: number;
  readonly trackByEntity = trackByEntity;

  @ViewChild('myDiv', { static: false }) myDiv!: ElementRef;

  constructor(private ocupacaoService: OcupacaoService, private casualService: CasualService,
              private projetoService: ProjetoService, private fshare: FuncShareService,
              private dialog: MatDialog, private classService: ClasseService, private store: Store<any>,
              private accountService: SessionStorageService,
              private accountServiceLocal: LocalStorageService,
              private templateService: TemplateService, private subareaService: SubareaService) {
    
    this.user$ = this.store.select('userReducer');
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
    // Only reload when the logged user actually changes (and ignore the placeholder user with id 0);
    // before, every emission of the user state fired a new batch of ~8 nested requests.
    const usuarioID$ = this.user$.pipe(
      map(user => user?.idusuario),
      filter(usuarioID => !!usuarioID),
      distinctUntilChanged()
    );
    // reload$ fires when a task is saved / removed in one of the carousels: the task may now
    // belong to another list (e.g. it got a date, or was marked as done), so all lists are rebuilt.
    this.userSubscription = combineLatest([usuarioID$, this.reload$.pipe(startWith(undefined))]).pipe(
      switchMap(([usuarioID]) => {
        const casual$ = forkJoin([
          this.casualService.getRequestCasualTask(usuarioID),
          this.projetoService.getRequestProjectTask(usuarioID)
        ]).pipe(map(([casual, projeto]) => ({ key: 0, value: casual.concat(projeto) })));

        const late$ = forkJoin([
          this.casualService.getIfDiariasPendente(),
          this.casualService.getRequestLate(usuarioID),
          this.projetoService.getRequestLate(usuarioID)
        ]).pipe(map(([pendentes, casualLate, projetoLate]) => {
          // Resetting overdue daily tasks is a one-off per user, not something to redo on every reload.
          if (this.dailyResetFor != usuarioID) {
            this.dailyResetFor = usuarioID;
            this.resetDailyTasks(pendentes);
          }
          // Filter instead of splicing inside for...of, which skipped the element after each removal.
          const pendentesIds = new Set(pendentes.map(task => task.idtask));
          const late = casualLate.filter(task => !pendentesIds.has(task.idtask));
          return { key: 1, value: late.concat(projetoLate) };
        }));

        const undefined$ = forkJoin([
          this.casualService.getRequestUndefined(usuarioID),
          this.projetoService.getRequestUndefined(usuarioID)
        ]).pipe(map(([casual, projeto]) => ({ key: 2, value: casual.concat(projeto) })));

        // A failing group must not prevent the other lists from rendering.
        return merge(
          casual$.pipe(catchError(() => EMPTY)),
          late$.pipe(catchError(() => EMPTY)),
          undefined$.pipe(catchError(() => EMPTY))
        );
      })
    ).subscribe({
      next: ({ key, value }) => {
        const lista = [...this.lista];
        lista[key] = value;
        this.lista = lista;
      },
      error: _ => {}
    });
  }

  reload(): void {
    this.reload$.next();
  }

  private resetDailyTasks(pendentes: Array<any>): void {
    for (const i of pendentes){
      forkJoin([
        this.casualService.pesquisarClassePorIdTask(i.idtask),
        this.casualService.pesquisarPorId(i.idtask)
      ]).pipe(
        switchMap(([classe, casualTask]) => {
          casualTask.classe = classe;
          casualTask.data = new Date('');
          casualTask.etiqueta = 'undone';
          return this.casualService.atualizar(casualTask);
        })
      ).subscribe({ next: _ => {}, error: _ => {} });
    }
  }

  ngOnDestroy(): void {
    if (this.userSubscription) {
      this.userSubscription.unsubscribe();
    }
    this.subareaRequest?.unsubscribe();
    this.destroy$.next();
    this.destroy$.complete();
  }

  ngOnChanges(): void{
    if(this.subarea != undefined){
      this.subareaRequest?.unsubscribe();
      // The subarea emitted by the workspace already carries its occupations (loaded with the window).
      if (this.subarea.ocupacoes?.length) {
        this.ocupacoes = OrdemDependency.ordenar(this.subarea.ocupacoes);
        return;
      }
      this.subareaRequest = this.subareaService.pesquisarPorId(this.subarea.idsubarea).subscribe(
        it => {
          this.ocupacoes =  OrdemDependency.ordenar(it.ocupacoes);
        }
      )
    }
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
      this.show = index;
    }
  }

}
