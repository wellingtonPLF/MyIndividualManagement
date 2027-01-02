import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { Observable, of, throwError } from 'rxjs';

import { ExperienceGuard } from './experience.guard';
import { AuthService } from '../service/auth/auth.service';

describe('ExperienceGuard', () => {
  const dispatch = jasmine.createSpy();
  const activate = (isLoggedIn: Observable<boolean>) => {
    let result: any;
    dispatch.calls.reset();
    TestBed.configureTestingModule({ providers: [
      { provide: AuthService, useValue: { isLoggedIn: () => isLoggedIn } },
      { provide: Router, useValue: { createUrlTree: (path: string[]) => path[0] } },
      { provide: Store, useValue: { dispatch } }
    ] });
    TestBed.inject(ExperienceGuard).canActivate().subscribe(it => result = it);
    return result;
  };

  it('opens without an account when the server is online', () => {
    expect(activate(of(false))).toBeTrue();
    expect(dispatch.calls.mostRecent().args[0].payload.idusuario).toBeFalsy();
  });

  it('opens when the server is offline', () => {
    expect(activate(throwError(() => new Error('offline')))).toBeTrue();
  });

  it('sends who is logged in to their own space', () => {
    expect(activate(of(true))).toBe('management');
    expect(dispatch).not.toHaveBeenCalled();
  });
});
