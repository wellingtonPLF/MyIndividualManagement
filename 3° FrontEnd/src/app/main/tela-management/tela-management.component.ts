import {Component, HostListener, OnDestroy, OnInit} from '@angular/core';
import {SessionStorageService} from "../../shared/service/session-storage.service";
import {LocalStorageService} from "../../shared/service/local-storage.service";
import {Usuario} from "../../shared/model/usuario";
import {Atividade} from "../../shared/model/atividade";
import { FuncShareService } from 'src/app/shared/utils/func-share.service';
import { ScreenWidthSize } from 'src/app/shared/enum/screenWidthSize';
import { Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { Observable, Subscription } from 'rxjs';
import { UsuarioService } from 'src/app/shared/service/usuario.service';
import { AuthService } from 'src/app/shared/service/auth/auth.service';
import { INITIAL_RX_USER_STATE } from 'src/app/shared/ngRx/state/user.rx_state';

@Component({
  selector: 'app-tela-management',
  templateUrl: './tela-management.component.html',
  styleUrls: ['./tela-management.component.scss']
})
export class TelaManagementComponent implements OnInit, OnDestroy {
  //Must Be instanced
  userSubscription!: Subscription;
  user$!: Observable<any>;
  usuario!: Usuario;
  atividade!: Atividade;
  // -------------------------
  hide: boolean = false;
  stopCheck: boolean = false;
  maxWidthScreen: number = ScreenWidthSize.maxWidth;
  windowBool: boolean = window.innerWidth > 642
  isLoggedIn: boolean = false;
  activity$!: Observable<any>;

  constructor(private fshare: FuncShareService, private authService: AuthService,
              private store: Store<any>, private userService: UsuarioService, private router: Router) {
    this.atividade = new Atividade('');
    this.usuario = new Usuario();
    this.user$ = this.store.select('userReducer');
    this.activity$ = this.store.select('activityReducer');
  }

  ngOnInit(): void {
    if (window.innerWidth < 640) {
      this.hide = true
      this.fshare.sendClickEvent(this.hide);
      // Keep the store in sync, components created later read the side state from it.
      this.store.dispatch({type: 'hideLeftSide', payload: this.hide})
    }

    this.userSubscription = this.user$.subscribe(
      it => {
        this.usuario = {...it}
        // The initial (placeholder) user has id 0: that is the offline "Experience" mode.
        this.isLoggedIn = !!it?.idusuario;
        this.store.dispatch({type: 'activity', payload: { position: 0, list: this.usuario.atividades } })
      }
    )
  }

  // HostListener is removed automatically when the component is destroyed; the previous
  // window.addEventListener was never removed and piled up on every visit to this screen.
  @HostListener('window:resize')
  onResize(): void {
    this.windowBool = window.innerWidth > 642
    if (window.innerWidth < 645 && this.hide == false) {
      this.hide = true;
      this.fshare.sendClickEvent(this.hide);
      this.store.dispatch({type: 'hideLeftSide', payload: this.hide})
    }
  }

  ngDoCheck(): void {
    if (this.stopCheck == false) {
      if (this.atividade.janelas.length != 0) {
        this.hide = window.innerWidth < 642
        this.stopCheck = true
      }
    }
  }

  ngOnDestroy(): void {
    if (this.userSubscription) {
      this.userSubscription.unsubscribe();
    }
  }

  signOut(): void{
    this.authService.logOut().subscribe(
      {
        // Only after the session ends: the first page asks if there is one.
        next: _ => this.router.navigate(['']),
        error: _ => this.router.navigate([''])
      }
    )
  }

  hideLeft(): void {
    this.hide = !this.hide
    this.fshare.sendClickEvent(this.hide);
    this.store.dispatch({type: 'hideLeftSide', payload: this.hide})
  }
}
 