import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { FormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { Store } from '@ngrx/store';

import { LoginUsuarioComponent } from './login-usuario.component';
import { environment } from 'src/environments/environment';

describe('LoginUsuarioComponent', () => {
  let component: LoginUsuarioComponent;
  let fixture: ComponentFixture<LoginUsuarioComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ LoginUsuarioComponent ],
      imports: [ HttpClientTestingModule, FormsModule, RouterTestingModule ],
      providers: [ { provide: Store, useValue: { dispatch: () => {} } } ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(LoginUsuarioComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  const sentRemember = () => {
    component.auth.username = 'someone';
    component.auth.password = 'password';
    component.validateUser();
    return TestBed.inject(HttpTestingController)
      .expectOne(`${environment.apiUrl}/credentials/authentication`).request.body.remember;
  };

  it('should not ask to be remembered by default', () => {
    expect(sentRemember()).toBe(false);
  });

  it('should ask to be remembered when the box is checked', () => {
    fixture.nativeElement.querySelector('#remember').click();
    expect(sentRemember()).toBe(true);
  });

  it('should say what is wrong and keep the username', () => {
    const message = () => {
      fixture.detectChanges();
      return fixture.nativeElement.querySelector('[role="alert"]')?.textContent.trim();
    };
    component.validateUser();
    expect(message()).toBe('Preencha o usuário e a senha.');
    sentRemember();
    expect(component.loading).toBeTrue();
    component.validateUser();
    component.loading = false;
    component.auth.password = 'password';
    component.validateUser();
    const requests = TestBed.inject(HttpTestingController).match(`${environment.apiUrl}/credentials/authentication`);
    expect(requests.length).toBe(1);
    requests[0].flush({ error: 'Incorrect Password, try again.' }, { status: 403, statusText: 'x' });
    expect(message()).toContain('Usuário ou senha incorretos.');
    expect([component.auth.username, component.auth.password]).toEqual(['someone', '']);
    expect(component.loading).toBeFalse();
  });
});
