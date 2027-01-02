import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { Store } from '@ngrx/store';
import { of, throwError } from 'rxjs';

import { CadastroUsuarioComponent } from './cadastro-usuario.component';
import { UsuarioFactory } from '../../shared/factoryDirectory/usuarioFactory';
import { AuthService } from '../../shared/service/auth/auth.service';
import { MensagemService } from '../../shared/service/mensagem.service';
import { TemplateService } from '../../shared/service/template.service';
import { UsuarioService } from '../../shared/service/usuario.service';

describe('CadastroUsuarioComponent', () => {
  let component: CadastroUsuarioComponent;
  let fixture: ComponentFixture<CadastroUsuarioComponent>;
  let inserir: jasmine.Spy;
  let error: jasmine.Spy;
  const query = (selector: string) => fixture.nativeElement.querySelector(selector);
  const fill = (values: { [id: string]: string }) => {
    Object.entries(values).forEach(([id, value]) => {
      query('#' + id).value = value;
      query('#' + id).dispatchEvent(new Event('input'));
    });
    fixture.detectChanges();
  };
  const submit = () => {
    query('button[type=submit]').click();
    fixture.detectChanges();
  };
  const hints = () => Array.from(fixture.nativeElement.querySelectorAll('.doubt')).map((it: any) => it.getAttribute('data-tooltip'));
  const valid = { username: 'someone', password: 'Senha123!@#', confirmPassword: 'Senha123!@#', email: 'someone@example.com' };

  beforeEach(async () => {
    inserir = jasmine.createSpy();
    error = jasmine.createSpy();
    spyOn(UsuarioFactory, 'criarUsuario');
    await TestBed.configureTestingModule({
      declarations: [ CadastroUsuarioComponent ],
      imports: [ FormsModule, ReactiveFormsModule, RouterTestingModule ],
      providers: [
        { provide: AuthService, useValue: {} }, { provide: Store, useValue: {} },
        { provide: MensagemService, useValue: { error } },
        { provide: TemplateService, useValue: { pesquisarPorId: () => of({}) } },
        { provide: UsuarioService, useValue: { inserir } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(CadastroUsuarioComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('marks the rules of the password that are met', () => {
    expect(query('.rule')).toBeNull();
    fill({ password: 'senha123' });
    const ok = Array.from(fixture.nativeElement.querySelectorAll('.rule')).map((it: any) => it.classList.contains('is-ok'));
    expect(ok).toEqual([true, true, false, true, false]);
  });

  it('shows what is invalid without sending it', () => {
    fill({ username: 'ab', email: 'x' });
    submit();
    expect(fixture.nativeElement.querySelectorAll('.red').length).toBe(4);
    expect(hints()).toEqual(['Use pelo menos 5 caracteres.', 'Repita a mesma senha.', 'Digite um e-mail válido.']);
    expect(inserir).not.toHaveBeenCalled();
  });

  it('accepts the confirmation after the password is corrected', () => {
    fill({ ...valid, password: 'Outra123!@#' });
    expect(component.reactiveForm.valid).toBeFalse();
    fill({ password: valid.password });
    expect(component.reactiveForm.valid).toBeTrue();
  });

  it('tells which data is already in use, and not for other failures', () => {
    fill(valid);
    inserir.and.returnValue(throwError(() => ({ status: 500, error: { error: 'user username already in use!' } })));
    submit();
    expect(hints()).toEqual(['Este usuário já existe.']);
    inserir.and.returnValue(throwError(() => ({ status: 400, error: { error: 'user email already in use!' } })));
    submit();
    expect(hints()).toEqual(['Este e-mail já está em uso.']);
    expect(error).not.toHaveBeenCalled();
    inserir.and.returnValue(throwError(() => ({ status: 0 })));
    submit();
    expect(hints()).toEqual([]);
    expect(error).toHaveBeenCalledTimes(1);
    expect(component.loading).toBeFalse();
  });
});
