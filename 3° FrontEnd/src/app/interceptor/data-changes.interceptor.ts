import { Injectable } from '@angular/core';
import { HttpEvent, HttpHandler, HttpInterceptor, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

import { environment } from '../../environments/environment';
import { DataChangesService } from '../shared/service/data-changes.service';

const WORKSPACE = /^\/(atividade|janela|subarea|ocupacao|classe|casual|projeto|task)(\/|\?|$)/;

/** Announces every successful change, so that no screen has to remember to do it. */
@Injectable()
export class DataChangesInterceptor implements HttpInterceptor {

  constructor(private changes: DataChangesService) {}

  intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    const path = request.url.startsWith(environment.apiUrl) ? request.url.slice(environment.apiUrl.length) : '';
    if (request.method == 'GET' || !WORKSPACE.test(path)) {
      return next.handle(request);
    }
    return next.handle(request).pipe(tap(event => {
      if (event instanceof HttpResponse) {
        this.changes.saved$.next();
      }
    }));
  }
}
