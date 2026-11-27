import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SessionService } from '../services/session.service';
import { getStorageItem } from '../utils/storage';

export const SKIP_AUTH = new HttpContextToken<boolean>(() => false);

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(SessionService);
  const isApiRequest = req.url.startsWith(environment.apiUrl);

  let outgoing = req;

  if (isApiRequest) {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };

    if (!req.context.get(SKIP_AUTH)) {
      const token = session.token() || getStorageItem<string | null>('clothes_auth_token', null);
      if (token && !req.headers.has('Authorization')) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const sessionKey = getStorageItem<string | null>('clothes_session_key', null);
      if (sessionKey && !req.headers.has('X-Session-Key')) {
        headers['X-Session-Key'] = sessionKey;
      }
    }

    outgoing = req.clone({ setHeaders: headers });
  }

  return next(outgoing).pipe(
    catchError((err: unknown) => {
      if (isApiRequest && err instanceof HttpErrorResponse && err.status === 401) {
        session.clearSession();
      }
      return throwError(() => err);
    }),
  );
};
