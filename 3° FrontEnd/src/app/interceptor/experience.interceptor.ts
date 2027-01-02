import { Injectable } from '@angular/core';
import { HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, throwError } from 'rxjs';

/**
 * The Experience mode has no account and must not touch the server: its items have no id and the screens
 * would use their position instead, reading and changing somebody else's items.
 * The requests fail as if the server were offline, so the screens use their local data.
 */
@Injectable()
export class ExperienceInterceptor implements HttpInterceptor {

  // Needed to know if there is a session and to leave this mode.
  private readonly allowed = ['/assets/', '/credentials/', '/usuarios/getUser', '/usuarios/checkLimit'];

  constructor(private router: Router) {}

  intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    const isExperience = this.router.url.split(/[?#]/)[0] == '/experience';
    if (isExperience && !this.allowed.some(path => request.url.includes(path))) {
      return throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Experience mode', url: request.url }));
    }
    return next.handle(request);
  }
}
