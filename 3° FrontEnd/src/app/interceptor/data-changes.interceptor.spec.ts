import { HTTP_INTERCEPTORS, HttpClient } from '@angular/common/http';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../environments/environment';
import { DataChangesService } from '../shared/service/data-changes.service';
import { DataChangesInterceptor } from './data-changes.interceptor';

describe('DataChangesInterceptor', () => {
  it('announces only the successful changes of the workspace', () => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [{ provide: HTTP_INTERCEPTORS, useClass: DataChangesInterceptor, multi: true }]
    });
    const http = TestBed.inject(HttpClient);
    const server = TestBed.inject(HttpTestingController);
    const saved = jasmine.createSpy();
    TestBed.inject(DataChangesService).saved$.subscribe(saved);
    const send = (method: string, path: string, status = 200) => {
      http.request(method, environment.apiUrl + path).subscribe({ error: () => {} });
      server.expectOne(environment.apiUrl + path).flush({}, { status, statusText: 'x' });
    };

    send('GET', '/projeto/1');
    send('POST', '/credentials/refresh');
    send('PUT', '/projeto/1', 500);
    expect(saved).not.toHaveBeenCalled();
    send('PUT', '/projeto/1');
    send('DELETE', '/casual/2');
    send('POST', '/janela');
    expect(saved).toHaveBeenCalledTimes(3);
  });
});
