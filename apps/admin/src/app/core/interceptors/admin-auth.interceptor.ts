import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ADMIN_TOKEN_KEY, AdminSessionService } from '../services/admin-session.service';
import { getStorageItem } from '../utils/storage';

export const SKIP_ADMIN_AUTH = new HttpContextToken<boolean>(() => false);

export const adminAuthInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(AdminSessionService);
  const router = inject(Router);
  const isApiRequest = req.url.startsWith(environment.apiUrl);

  let outgoing = req;

  if (isApiRequest) {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };

    if (!req.context.get(SKIP_ADMIN_AUTH)) {
      const token = session.token() || getStorageItem<string | null>(ADMIN_TOKEN_KEY, null);
      if (token && !req.headers.has('Authorization')) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }

    outgoing = req.clone({ setHeaders: headers });
  }

  return next(outgoing).pipe(
    catchError((err: unknown) => {
      if (
        isApiRequest &&
        !req.context.get(SKIP_ADMIN_AUTH) &&
        err instanceof HttpErrorResponse &&
        (err.status === 401 || err.status === 403)
      ) {
        session.clearSession();
        if (!router.url.startsWith('/login')) {
          void router.navigate(['/login']);
        }
      }
      return throwError(() => err);
    }),
  );
};
