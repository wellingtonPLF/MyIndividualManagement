import { Component, OnInit } from '@angular/core';
import {UsuarioService} from "../../shared/service/usuario.service";
import {Usuario} from "../../shared/model/usuario";
import {Router} from "@angular/router";
import {FormGroup} from "@angular/forms";
import {SignupvalidationService} from "../../shared/service/signupvalidation.service";
import {MensagemService} from "../../shared/service/mensagem.service";
import {TemplateService} from "../../shared/service/template.service";
import {UsuarioFactory} from "../../shared/factoryDirectory/usuarioFactory";
import { Auth } from 'src/app/shared/model/auth';
import { AuthService } from 'src/app/shared/service/auth/auth.service';
import { HttpStatusCode } from '@angular/common/http';
import { Store } from '@ngrx/store';
import { userAction } from 'src/app/shared/ngRx/action/system.action';

@Component({
  selector: 'app-cadastro-usuario',
  templateUrl: './cadastro-usuario.component.html',
  styleUrls: ['./cadastro-usuario.component.scss']
})
export class CadastroUsuarioComponent implements OnInit {
  auth!: Auth;
  usuario!: Usuario;

  //ShowPassword
  password: string = 'password';
  showPassword: boolean = false;
  repeatpassword: string = 'password';
  showConfirmPassword: boolean = false;

  //Validation
  reactiveForm!: FormGroup;
  invalid: Array<string> = [];
  loading: boolean = false;
  readonly passwordRules = [
    { error: 'minlength', text: 'Pelo menos 8 caracteres' },
    { error: 'hasNumber', text: 'Pelo menos 1 número' },
    { error: 'hasCapitalCase', text: 'Pelo menos 1 letra maiúscula' },
    { error: 'hasSmallCase', text: 'Pelo menos 1 letra minúscula' },
    { error: 'hasSpecialCharacters', text: 'Pelo menos 3 caracteres especiais seguidos' }
  ];

  constructor(private authService: AuthService, private templateService: TemplateService,
              private router: Router, private validate : SignupvalidationService,
              private snackResult : MensagemService, private usuarioService: UsuarioService, private store: Store<any>) {
    this.auth = new Auth();
    this.usuario = new Usuario();
    this.reactiveForm = this.validate.createSignupForm();
  }

  ngOnInit(): void {}

  validations(): any{
    return this.reactiveForm.controls
  }

  get usernameHint(): string {
    return this.invalid.includes('nameInUse') ? 'Este usuário já existe.' : 'Use pelo menos 5 caracteres.';
  }

  get emailHint(): string {
    return this.invalid.includes('emailInUse') ? 'Este e-mail já está em uso.' : 'Digite um e-mail válido.';
  }

  validateSignUp(): void{
    if (this.loading) {
      return;
    }
    this.invalid = []

    if(!this.reactiveForm.invalid){

      this.loading = true;
      this.templateService.pesquisarPorId(1).subscribe({
        error: _ => {
          this.loading = false;
          this.snackResult.error('Não foi possível conectar ao servidor.');
        },
        next: result => {
          UsuarioFactory.criarUsuario(result, this.usuario);
          this.usuario.nome = this.auth.username ?? '';
          this.usuarioService.inserir({auth: this.auth, user: this.usuario}).subscribe({
              next: _ => {
                this.snackResult.success("Cadastro realizado com sucesso!")
                // The store still has the user without an account.
                this.usuarioService.getAuthenticatedUser().subscribe({
                  next: it => {
                    if (parseInt(it.status) != HttpStatusCode.Unauthorized) {
                      this.store.dispatch(userAction(it.data))
                    }
                    this.router.navigate(['management'])
                  },
                  error: _ => this.router.navigate(['management'])
                })
              },
              error: e => {
                this.loading = false;
                this.usuario.atividades = []
                const message = String(e.error?.error ?? '');
                if(message.includes('limit user')){
                  this.snackResult.error('O limite de usuários foi atingido.');
                }
                else if(e.status == HttpStatusCode.InternalServerError && message.includes('username')){
                  this.invalid.push('username')
                  this.invalid.push('nameInUse')
                }
                else if(e.status == HttpStatusCode.BadRequest){
                  this.invalid.push('email')
                  this.invalid.push('emailInUse')
                }
                else {
                  this.snackResult.error('Não foi possível criar a conta. Tente novamente.');
                }
              }
            }
          )
        }
      })
    }
    else{
      if(this.reactiveForm.controls.password.errors){
        this.invalid.push('password')
      }

      if(this.reactiveForm.controls.confirmPassword.errors){
        this.invalid.push('confirmPassword')
      }

      if(this.reactiveForm.controls.username.errors){
        this.invalid.push('username');
        this.invalid.push('atleastfive');
      }

      if(this.reactiveForm.controls.email.errors){
        this.invalid.push('email');
        this.invalid.push('fakeMail');
      }
    }
  }

  showpassword(run: string): void{
    if(run == 'password'){
      if (this.password === 'password') {
        this.password = 'text';
        this.showPassword = true;
      } else {
        this.password = 'password';
        this.showPassword = false;
      }
    }
    if(run == 'confirmPassword'){
      if (this.repeatpassword === 'password') {
        this.repeatpassword = 'text';
        this.showConfirmPassword = true;
      } else {
        this.repeatpassword = 'password';
        this.showConfirmPassword = false;
      }
    }
  }
}
