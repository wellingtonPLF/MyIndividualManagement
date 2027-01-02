import {Component, HostListener, OnDestroy, OnInit} from '@angular/core';
import {SessionStorageService} from "../../shared/service/session-storage.service";
import {LocalStorageService} from "../../shared/service/local-storage.service";
import {Usuario} from "../../shared/model/usuario";
import {UsuarioService} from "../../shared/service/usuario.service";
import { Store } from '@ngrx/store';
import { Observable, Subscription } from 'rxjs';
import { AuthService } from 'src/app/shared/service/auth/auth.service';
import { HttpStatusCode } from '@angular/common/http';
import { ServerService } from 'src/app/shared/service/server/server.service';

@Component({
  selector: 'app-tela-principal',
  templateUrl: './tela-principal.component.html',
  styleUrls: ['./tela-principal.component.scss']
})
export class TelaPrincipalComponent implements OnInit, OnDestroy {

  
  widthScreen: boolean = window.innerWidth >= 500;
  searchUser: any = { value: '', status: false, active: false };

  user$!: Observable<any>;
  userSubscription!: Subscription;

  isOnline: boolean = false;
  isOffline: boolean = false;
  conta: boolean = false;

  /** Only who is not logged in: also false until the server answers, so the buttons do not appear and vanish. */
  get canTry(): boolean {
    return this.isOnline || this.isOffline;
  }
  

  constructor(private serverService: ServerService, private store: Store<any>, private userService: UsuarioService) {
    this.user$ = this.store.select('userReducer');
  }

  ngOnInit(): void {
    this.serverService.getInfo().subscribe(
      {
        next: _ => {
          this.userService.getAuthenticatedUser().subscribe(
            {
              next: it => {
                if (parseInt(it.status) != HttpStatusCode.Unauthorized) {
                  this.conta = true;
                  // What was changed since the login: the store only has the activities of that moment.
                  this.store.dispatch({type: 'user', payload: it.data});
                }
                else {
                  this.isOnline = true;
                }
              },
              error: _ => {
                this.isOnline = true;
              }
            }
          )
        },
        error: _ => {
          this.isOffline = true;
        }
      }
    )
  }

  @HostListener('window:resize')
  onResize(): void {
    this.widthScreen = window.innerWidth >= 500
  }

  ngOnDestroy(): void {
    if (this.userSubscription) {
      this.userSubscription.unsubscribe();
    }
  }

  readonly previewLanes = [
    { label: 'Easy', time: '1h', color: 'var(--mym-easy)', tasks: ['Responder e-mails', 'Lavar a louça'] },
    { label: 'Medium', time: '3h', color: 'var(--mym-medium)', tasks: ['Estudar Angular', 'Mercado'] },
    { label: 'Hard', time: '6h', color: 'var(--mym-hard)', tasks: ['Relatório mensal'] }
  ];

  readonly levels = [
    { title: 'Atividade', text: 'Uma frente da sua vida: trabalho, estudos, casa.' },
    { title: 'Janela', text: 'Um espaço dentro da atividade, montado a partir de um template.' },
    { title: 'Subárea', text: 'Agrupa por tipo: casual, projeto ou diária.' },
    { title: 'Ocupação', text: 'Um tema dentro da subárea.' },
    { title: 'Classe', text: 'O conjunto de tarefas, com o quê, como e por quê.' },
    { title: 'Tarefa', text: 'Dificuldade, data e etiqueta: a fazer, feita ou com problema.' }
  ];

  readonly difficulties = [
    { label: 'Easy', time: '1h', pct: '8%', color: 'var(--mym-easy)' },
    { label: 'Medium', time: '3h', pct: '25%', color: 'var(--mym-medium)' },
    { label: 'Hard', time: '6h', pct: '50%', color: 'var(--mym-hard)' },
    { label: 'Extreme', time: '12h', pct: '100%', color: 'var(--mym-extreme)' }
  ];

  scrollTo(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  search(): void{
    this.searchUser.status = !this.searchUser.status;
  }
}
