import { Injectable } from '@angular/core';
import {
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpInterceptor,
} from '@angular/common/http';
import { catchError, mergeMap, Observable, of, throwError } from 'rxjs';
import { AuthService } from '../service/auth/auth.service';
import { ErrorResult } from '../interfaces/I_ErrorResult';

// Any other failure (e.g. no connection) must not end the session.
const SESSION_ENDED = ['INVALID_USER', 'INVALID_AT', 'INVALID_RT', 'EXPIRED_RT'];

@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  
  constructor(private authService: AuthService){}

  intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    const modifiedRequest = request.clone({ withCredentials: true });
    
    return next.handle(modifiedRequest).pipe(
      catchError( (error) => {
        if(error.status == 401 && error.error?.type === "EXPIRED_AT") {
          return this.authService.refreshToken().pipe(
            catchError((msg: ErrorResult<String>) => {
              if (msg?.type == null) {
                // Not expired any more: another tab has already renewed it.
                return of(null);
              }
              if (SESSION_ENDED.includes(String(msg.type))){
                return this.authService.logOut();
              }
              return throwError(() => error);
            }),
            // After the catchError: a failure of this second try must not send the request again.
            mergeMap(() => next.handle(modifiedRequest))
          );
        }
        else {
          return throwError(() => error);
        }
      })
    );
  }
}
