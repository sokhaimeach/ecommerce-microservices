import {
  HttpBackend,
  HttpClient,
  HttpContextToken,
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpRequest,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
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
import { ADMIN_TOKEN_KEY, AdminSessionService } from '../services/admin-session.service';
import { getStorageItem } from '../utils/storage';

export const SKIP_ADMIN_AUTH = new HttpContextToken<boolean>(() => false);
const ADMIN_RETRIED_AFTER_REFRESH = new HttpContextToken<boolean>(() => false);

interface AdminRefreshResponse {
  access?: string;
  refresh?: string;
  tokens?: { access?: string; refresh?: string };
}

let isAdminRefreshing = false;
const adminRefreshSubject = new BehaviorSubject<string | null>(null);

export function resetAdminRefreshState(): void {
  isAdminRefreshing = false;
  adminRefreshSubject.next(null);
}

function isRefreshableAdminEndpoint(url: string): boolean {
  return (
    !url.includes('/auth/refresh/') &&
    !url.includes('/auth/admin/login/') &&
    !url.includes('/auth/login/') &&
    !url.includes('/auth/logout/')
  );
}

function attachAdminToken(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return req.clone({
    setHeaders: { Authorization: `Bearer ${token}` },
    context: req.context.set(ADMIN_RETRIED_AFTER_REFRESH, true),
  });
}

function forceAdminLogout(session: AdminSessionService, router: Router): void {
  session.clearSession();
  if (!router.url.startsWith('/login')) {
    void router.navigate(['/login']);
  }
}

function handleAdmin401Refresh(
  req: HttpRequest<unknown>,
  next: Parameters<HttpInterceptorFn>[1],
  session: AdminSessionService,
  router: Router,
  httpBackend: HttpBackend,
): Observable<import('@angular/common/http').HttpEvent<unknown>> {
  const refresh = session.refreshToken();
  if (!refresh || !session.hasValidRefreshToken()) {
    forceAdminLogout(session, router);
    return throwError(() => new HttpErrorResponse({ status: 401, url: req.url }));
  }

  if (!isAdminRefreshing) {
    isAdminRefreshing = true;
    adminRefreshSubject.next(null);

    const rawHttp = new HttpClient(httpBackend);
    return rawHttp
      .post<AdminRefreshResponse>(`${environment.apiUrl}/auth/refresh/`, { refresh })
      .pipe(
        switchMap((res) => {
          const newAccess = res.tokens?.access || res.access || '';
          const newRefresh = res.tokens?.refresh ?? res.refresh ?? refresh;
          if (!newAccess) {
            forceAdminLogout(session, router);
            return throwError(() => new HttpErrorResponse({ status: 401, url: req.url }));
          }
          session.setTokens(newAccess, newRefresh);
          adminRefreshSubject.next(newAccess);
          return next(attachAdminToken(req, newAccess));
        }),
        catchError((refreshErr: unknown) => {
          forceAdminLogout(session, router);
          adminRefreshSubject.next('');
          return throwError(() => refreshErr);
        }),
        finalize(() => {
          isAdminRefreshing = false;
        }),
      );
  }

  return adminRefreshSubject.pipe(
    filter((token): token is string => token !== null),
    take(1),
    switchMap((token) => {
      if (!token) {
        return throwError(() => new HttpErrorResponse({ status: 401, url: req.url }));
      }
      return next(attachAdminToken(req, token));
    }),
  );
}

export const adminAuthInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(AdminSessionService);
  const router = inject(Router);
  const httpBackend = inject(HttpBackend);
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
      if (isApiRequest && !req.context.get(SKIP_ADMIN_AUTH) && err instanceof HttpErrorResponse) {
        if (
          err.status === 401 &&
          !req.context.get(ADMIN_RETRIED_AFTER_REFRESH) &&
          isRefreshableAdminEndpoint(req.url)
        ) {
          return handleAdmin401Refresh(outgoing, next, session, router, httpBackend);
        }
        if (err.status === 401 || err.status === 403) {
          forceAdminLogout(session, router);
        }
      }
      return throwError(() => err);
    }),
  );
};
