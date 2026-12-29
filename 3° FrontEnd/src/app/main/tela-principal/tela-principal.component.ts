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
                }
                else {
                  this.isOnline = true;
                }
              },
              error: _ => {}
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

  search(): void{
    this.searchUser.status = !this.searchUser.status;
  }
}
