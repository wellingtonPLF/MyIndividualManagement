import {Component, OnInit} from '@angular/core';
import {UsuarioService} from "../../shared/service/usuario.service";
import {Router} from "@angular/router";
import { HttpStatusCode } from '@angular/common/http';
import { Store } from '@ngrx/store';
import { AuthService } from 'src/app/shared/service/auth/auth.service';
import { Auth } from 'src/app/shared/model/auth';
import { userAction } from 'src/app/shared/ngRx/action/system.action';

@Component({
  selector: 'app-login-usuario',
  templateUrl: './login-usuario.component.html',
  styleUrls: ['./login-usuario.component.scss']
})
export class LoginUsuarioComponent implements OnInit {
  auth!: Auth;

  //Show Passowrd
  show: boolean = false;
  password: string = 'password';

  //Invalid User
  message: string = '';

  //Numero de Tentativas
  count: number = 0;

  loading: boolean = false;

  //CheckButton
  check: boolean = false;

  constructor(private userService: UsuarioService, private authService: AuthService,
    private store: Store<any>, private router: Router) {
    this.auth = new Auth();
  }

  ngOnInit(): void {}

  validateUser(): void {
    if (this.loading) {
      return;
    }
    if (!this.auth.username || !this.auth.password) {
      this.message = 'Preencha o usuário e a senha.';
      return;
    }
    if (this.auth.password.length < 7) {
      this.usuarioInvalido('Usuário ou senha incorretos.');
      return;
    }

    this.loading = true;
    this.authService.authentication(this.auth, this.check).subscribe({
      next: _ => {
        this.userService.getAuthenticatedUser().subscribe(
          {
            next: it => {
              // The answer is 200 even without a session (e.g. the browser blocked the cookie).
              if (parseInt(it.status) == HttpStatusCode.Unauthorized) {
                this.usuarioInvalido('Não foi possível iniciar a sessão.');
                return;
              }
              this.store.dispatch(userAction(it.data))
              this.router.navigate(['/management'])
            },
            error: _ => {
              this.usuarioInvalido('Não foi possível iniciar a sessão.');
            }
          }
        )
      },
      error: msg => {
        this.usuarioInvalido(this.translate(msg?.error));
      }
    })
  }

  showpassword(): void{
      if (this.password === 'password') {
        this.password = 'text';
        this.show = true;
      } else {
        this.password = 'password';
        this.show = false;
      }
  }

  private translate(error?: string): string {
    if (error == undefined) {
      return 'Não foi possível conectar ao servidor.';
    }
    return /not found|incorrect/i.test(error) ? 'Usuário ou senha incorretos.' : error;
  }

  usuarioInvalido(msg: string): void{
    this.loading = false;
    this.auth.password = '';
    this.count += 1;
    this.message = msg;
  }
}
