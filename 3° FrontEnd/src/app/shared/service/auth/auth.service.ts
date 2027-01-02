import { HttpClient, HttpEvent } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { catchError, finalize, Observable, share, throwError } from 'rxjs';
import { StatusResult } from '../../interfaces/I_StatusResult';
import { Auth } from '../../model/auth';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  URL_Auth: string;
  private refresh$?: Observable<StatusResult<string>>;

  constructor(private httpClient: HttpClient) {
    this.URL_Auth = `${environment.apiUrl}/credentials`;
  }

  setApiUrl(newUrl: string) {
    this.URL_Auth = newUrl;
  }

  /** @param remember stay logged in after the browser is closed */
  public authentication(auth: Auth, remember: boolean): Observable<StatusResult<string>>{
    return this.httpClient.post<StatusResult<string>>(`${this.URL_Auth}/authentication`, 
    { ...Auth.refract(auth), remember }).pipe(
      catchError( error => {
          return throwError(() => error.error);
        })
      );
  }

  public isLoggedIn(): Observable<boolean>{
    return this.httpClient.get<boolean>(`${this.URL_Auth}/isLoggedIn`).pipe(
      catchError( error => {
        return throwError(() => error);
      })
    );
  } 

  public authUpdate(auth: Auth): Observable<StatusResult<string>>{
    return this.httpClient.post<StatusResult<string>>(`${this.URL_Auth}/authUpdate`, 
    Auth.refract(auth)).pipe(
      catchError( error => {
          return throwError(() => error.error);
        })
      );
  }

  public acceptAuth(auth: Auth): Observable<StatusResult<string>>{
    return this.httpClient.post<StatusResult<string>>(`${this.URL_Auth}/acceptAuth`, 
    Auth.refract(auth)).pipe(
      catchError( error => {
          return throwError(() => error.error);
        })
      );
  }

  /** One at a time: a second renewal would use tokens that the first one has just replaced. */
  public refreshToken(): Observable<StatusResult<string>>{
    this.refresh$ ??= this.httpClient.get<StatusResult<string>>(`${this.URL_Auth}/refresh`).pipe(
      catchError( error => {
        return throwError(() => error.error);
      }),
      finalize(() => this.refresh$ = undefined),
      share()
    );
    return this.refresh$;
  }

  public logOut(): Observable<StatusResult<string>>{
    return this.httpClient.get<StatusResult<string>>(`${this.URL_Auth}/logout`).pipe(
      catchError( error => {
        return throwError(() => error);
      })
    );
  }
}
