import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AdminSessionService } from '../services/admin-session.service';
import { adminGuard } from './admin-auth.guard';

describe('adminGuard (fail-closed server verification)', () => {
  let httpMock: HttpTestingController;
  let session: AdminSessionService;
  let router: Router;

  const dummyRoute = {} as ActivatedRouteSnapshot;
  const dummyState = { url: '/' } as RouterStateSnapshot;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    httpMock = TestBed.inject(HttpTestingController);
    session = TestBed.inject(AdminSessionService);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('redirects immediately to /login when no session exists', async () => {
    const result = await TestBed.runInInjectionContext(() => adminGuard(dummyRoute, dummyState));
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login');
  });

  it('rejects tampered localStorage session when GET /users/me/ fails with 401 (fail-closed)', async () => {
    session.setSession(
      { id: 1, email: 'forged@clothes.ec', username: 'forged', is_staff: true },
      'forged-token',
      null,
    );

    const guardPromise = TestBed.runInInjectionContext(() => adminGuard(dummyRoute, dummyState));

    const req = httpMock.expectOne(`${environment.apiUrl}/users/me/`);
    expect(req.request.method).toBe('GET');
    req.flush({ detail: 'Invalid token' }, { status: 401, statusText: 'Unauthorized' });

    const result = await guardPromise;
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login');
    expect(session.token()).toBeNull();
    expect(session.user()).toBeNull();
  });

  it('rejects session when GET /users/me/ reports is_staff=false', async () => {
    session.setSession(
      { id: 2, email: 'customer@clothes.ec', username: 'cust', is_staff: true },
      'customer-jwt',
      null,
    );

    const guardPromise = TestBed.runInInjectionContext(() => adminGuard(dummyRoute, dummyState));

    const req = httpMock.expectOne(`${environment.apiUrl}/users/me/`);
    req.flush({ id: 2, email: 'customer@clothes.ec', username: 'cust', is_staff: false });

    const result = await guardPromise;
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login');
    expect(session.token()).toBeNull();
  });

  it('allows access when GET /users/me/ confirms is_staff=true', async () => {
    session.setSession(
      { id: 3, email: 'staff@clothes.ec', username: 'staff', is_staff: true },
      'valid-staff-jwt',
      null,
    );

    const guardPromise = TestBed.runInInjectionContext(() => adminGuard(dummyRoute, dummyState));

    const req = httpMock.expectOne(`${environment.apiUrl}/users/me/`);
    req.flush({
      id: 3,
      email: 'staff@clothes.ec',
      username: 'staff',
      is_staff: true,
      is_superuser: true,
    });

    const result = await guardPromise;
    expect(result).toBe(true);
    expect(session.user()?.is_superuser).toBe(true);
  });
});
