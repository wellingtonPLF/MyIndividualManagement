import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { Store } from '@ngrx/store';
import { NEVER, Observable, of, throwError } from 'rxjs';

import { TelaPrincipalComponent } from './tela-principal.component';
import { ServerService } from 'src/app/shared/service/server/server.service';
import { UsuarioService } from '../../shared/service/usuario.service';

describe('TelaPrincipalComponent', () => {
  let fixture: ComponentFixture<TelaPrincipalComponent>;
  const links = (path: string): number => fixture.nativeElement.querySelectorAll('a[href="' + path + '"]').length;

  const open = (server: Observable<any>, user: Observable<any> = NEVER) => {
    TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [TelaPrincipalComponent],
      providers: [
        { provide: ServerService, useValue: { getInfo: () => server } },
        { provide: UsuarioService, useValue: { getAuthenticatedUser: () => user } },
        { provide: Store, useValue: { select: () => NEVER } }
      ]
    });
    fixture = TestBed.createComponent(TelaPrincipalComponent);
    fixture.detectChanges();
  };

  it('does not offer the Experience mode to who is logged in', () => {
    open(of({}), of({ status: '200' }));
    expect(links('/experience')).toBe(0);
    expect(links('/management')).toBe(3);
    expect(fixture.nativeElement.textContent).not.toContain('Experience');
  });

  it('offers it without a session', () => {
    open(of({}), of({ status: '401' }));
    expect(links('/experience')).toBe(3);
    expect(links('/cadastro')).toBe(3);
  });

  it('offers it when the session cannot be checked', () => {
    open(of({}), throwError(() => new Error('401')));
    expect(links('/experience')).toBe(3);
  });

  it('offers only it when the server is offline', () => {
    open(throwError(() => new Error('offline')));
    expect(links('/experience')).toBe(3);
    expect(links('/cadastro')).toBe(0);
  });

  it('waits for the answer', () => {
    open(NEVER);
    expect(links('/experience')).toBe(0);
  });
});
