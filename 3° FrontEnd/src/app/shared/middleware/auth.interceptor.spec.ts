import { TestBed } from '@angular/core/testing';
import { HTTP_INTERCEPTORS, HttpClient } from '@angular/common/http';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';

import { AuthInterceptor } from './auth.interceptor';
import { environment } from 'src/environments/environment';

describe('AuthInterceptor', () => {
  const refresh = `${environment.apiUrl}/credentials/refresh`;
  const logout = `${environment.apiUrl}/credentials/logout`;
  const unauthorized = { status: 401, statusText: 'Unauthorized' };
  let http: HttpClient;
  let server: HttpTestingController;

  const expire = (url: string) => server.expectOne(url).flush({ type: 'EXPIRED_AT' }, unauthorized);

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [{ provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true }]
    });
    http = TestBed.inject(HttpClient);
    server = TestBed.inject(HttpTestingController);
  });

  afterEach(() => server.verify());

  it('should renew the session and repeat the request', () => {
    let answer: any;
    http.get('/a').subscribe(it => answer = it);
    expire('/a');
    server.expectOne(refresh).flush({});
    server.expectOne('/a').flush('ok');
    expect(answer).toBe('ok');
  });

  it('should renew only once for simultaneous requests', () => {
    const answers: any[] = [];
    http.get('/a').subscribe(it => answers.push(it));
    http.get('/b').subscribe(it => answers.push(it));
    expire('/a');
    expire('/b');
    server.expectOne(refresh).flush({});
    server.expectOne('/a').flush('a');
    server.expectOne('/b').flush('b');
    expect(answers).toEqual(['a', 'b']);
  });

  it('should renew again the next time that the token expires', () => {
    for (let i = 0; i < 2; i++) {
      http.get('/a').subscribe();
      expire('/a');
      server.expectOne(refresh).flush({});
      server.expectOne('/a').flush('ok');
    }
  });

  it('should not send the request a third time when the repeated one fails', () => {
    let status = 0;
    http.post('/a', {}).subscribe({ error: e => status = e.status });
    expire('/a');
    server.expectOne(refresh).flush({});
    server.expectOne('/a').flush('x', { status: 500, statusText: 'Error' });
    expect(status).toBe(500);
  });

  it('should log out when the session can not be renewed', () => {
    http.get('/a').subscribe();
    expire('/a');
    server.expectOne(refresh).flush({ type: 'EXPIRED_RT' }, unauthorized);
    server.expectOne(logout).flush({});
    server.expectOne('/a').flush('ok');
  });

  it('should keep the session when there is no connection to renew it', () => {
    let status = 0;
    http.get('/a').subscribe({ error: e => status = e.status });
    expire('/a');
    server.expectOne(refresh).error(new ProgressEvent('error'));
    expect(status).toBe(401);
  });
});
