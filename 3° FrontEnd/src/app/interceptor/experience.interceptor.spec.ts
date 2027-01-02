import { HTTP_INTERCEPTORS, HttpClient } from '@angular/common/http';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { ExperienceInterceptor } from './experience.interceptor';

describe('ExperienceInterceptor', () => {
  const router = { url: '/' };
  let http: HttpClient;
  let server: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        { provide: Router, useValue: router },
        { provide: HTTP_INTERCEPTORS, useClass: ExperienceInterceptor, multi: true }
      ]
    });
    http = TestBed.inject(HttpClient);
    server = TestBed.inject(HttpTestingController);
  });

  afterEach(() => server.verify());

  it('does not send requests in the Experience mode', () => {
    router.url = '/experience?id=0';
    const error = jasmine.createSpy();
    http.get('http://localhost:8080/janela/1').subscribe({ error });
    http.put('http://localhost:8080/janela/1', {}).subscribe({ error });
    expect(error).toHaveBeenCalledTimes(2);
  });

  it('keeps the local files and the session check', () => {
    router.url = '/experience';
    http.get('http://localhost:4200/assets/null_object/first_template.json').subscribe();
    http.get('http://localhost:8080/credentials/isLoggedIn').subscribe();
    server.expectOne(it => it.url.includes('/assets/'));
    server.expectOne(it => it.url.includes('/credentials/'));
  });

  it('does not change the other screens', () => {
    router.url = '/management';
    http.get('http://localhost:8080/janela/1').subscribe();
    server.expectOne('http://localhost:8080/janela/1');
  });
});
