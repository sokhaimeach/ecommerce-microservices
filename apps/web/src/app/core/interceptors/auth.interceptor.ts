import {
  HttpBackend,
  HttpClient,
  HttpContextToken,
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpRequest,
} from '@angular/common/http';
import { inject } from '@angular/core';
import {
  BehaviorSubject,
  Observable,
  catchError,
  filter,
  finalize,
  switchMap,
  take,
  throwError,
} from 'rxjs';
import { environment } from '../../../environments/environment';
import { AUTH_TOKEN_KEY, SessionService } from '../services/session.service';
import { getStorageItem } from '../utils/storage';

export const SKIP_AUTH = new HttpContextToken<boolean>(() => false);
const RETRIED_AFTER_REFRESH = new HttpContextToken<boolean>(() => false);

interface RefreshResponse {
  access?: string;
  refresh?: string;
  tokens?: { access?: string; refresh?: string };
}

let isRefreshing = false;
const refreshTokenSubject = new BehaviorSubject<string | null>(null);

export function resetAuthRefreshState(): void {
  isRefreshing = false;
  refreshTokenSubject.next(null);
}

function isRefreshableEndpoint(url: string): boolean {
  return (
    !url.includes('/auth/refresh/') &&
    !url.includes('/auth/login/') &&
    !url.includes('/auth/register/') &&
    !url.includes('/auth/logout/')
  );
}

function attachToken(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return req.clone({
    setHeaders: { Authorization: `Bearer ${token}` },
    context: req.context.set(RETRIED_AFTER_REFRESH, true),
  });
}

function handle401Refresh(
  req: HttpRequest<unknown>,
  next: Parameters<HttpInterceptorFn>[1],
  session: SessionService,
  httpBackend: HttpBackend,
): Observable<import('@angular/common/http').HttpEvent<unknown>> {
  const refresh = session.refreshToken();
  if (!refresh || !session.hasValidRefreshToken()) {
    session.clearSession();
    return throwError(() => new HttpErrorResponse({ status: 401, url: req.url }));
  }

  if (!isRefreshing) {
    isRefreshing = true;
    refreshTokenSubject.next(null);

    const rawHttp = new HttpClient(httpBackend);
    return rawHttp
      .post<RefreshResponse>(`${environment.apiUrl}/auth/refresh/`, { refresh })
      .pipe(
        switchMap((res) => {
          const newAccess = res.tokens?.access || res.access || '';
          const newRefresh = res.tokens?.refresh ?? res.refresh ?? refresh;
          if (!newAccess) {
            session.clearSession();
            return throwError(() => new HttpErrorResponse({ status: 401, url: req.url }));
          }
          session.setTokens(newAccess, newRefresh);
          refreshTokenSubject.next(newAccess);
          return next(attachToken(req, newAccess));
        }),
        catchError((refreshErr: unknown) => {
          session.clearSession();
          refreshTokenSubject.next('');
          return throwError(() => refreshErr);
        }),
        finalize(() => {
          isRefreshing = false;
        }),
      );
  }

  return refreshTokenSubject.pipe(
    filter((token): token is string => token !== null),
    take(1),
    switchMap((token) => {
      if (!token) {
        return throwError(() => new HttpErrorResponse({ status: 401, url: req.url }));
      }
      return next(attachToken(req, token));
    }),
  );
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(SessionService);
  const httpBackend = inject(HttpBackend);
  const isApiRequest = req.url.startsWith(environment.apiUrl);

  let outgoing = req;

  if (isApiRequest) {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };

    if (!req.context.get(SKIP_AUTH)) {
      const token = session.token() || getStorageItem<string | null>(AUTH_TOKEN_KEY, null);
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
      if (
        isApiRequest &&
        !req.context.get(SKIP_AUTH) &&
        !req.context.get(RETRIED_AFTER_REFRESH) &&
        isRefreshableEndpoint(req.url) &&
        err instanceof HttpErrorResponse &&
        err.status === 401
      ) {
        return handle401Refresh(outgoing, next, session, httpBackend);
      }
      return throwError(() => err);
    }),
  );
};
