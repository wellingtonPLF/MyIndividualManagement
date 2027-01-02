import { Injectable } from '@angular/core';
import { Router, UrlTree } from '@angular/router';
import { Store } from '@ngrx/store';
import { catchError, map, Observable, of, tap } from 'rxjs';
import { AuthService } from '../service/auth/auth.service';
import { INITIAL_RX_USER_STATE } from '../ngRx/state/user.rx_state';

/** Open to anyone without a session, with the server online or not. */
@Injectable({
  providedIn: 'root'
})
export class ExperienceGuard {
  constructor(private router: Router, private authService: AuthService, private store: Store<any>) {
  }

  canActivate(): Observable<boolean | UrlTree> {
    return this.authService.isLoggedIn().pipe(
      catchError(() => of(false)),
      map(loggedIn => loggedIn ? this.router.createUrlTree(['management']) : true),
      // Signing out keeps the account in the store: it must not appear here.
      tap(result => {
        if (result === true) {
          this.store.dispatch({type: 'user', payload: INITIAL_RX_USER_STATE});
        }
      })
    );
  }
}
