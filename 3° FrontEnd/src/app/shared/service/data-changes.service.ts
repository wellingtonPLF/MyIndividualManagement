import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

/** Tells when something of the workspace was created, changed or removed on the server. */
@Injectable({
  providedIn: 'root'
})
export class DataChangesService {
  readonly saved$ = new Subject<void>();
}
