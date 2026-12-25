import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { decodeJwtPayload } from '@ec/types';
import { SessionService } from '../services/session.service';

export const customerAuthGuard: CanActivateFn = (_route, state) => {
  const session = inject(SessionService);
  const router = inject(Router);

  if (session.isAuthenticated()) {
    return true;
  }

  return router.createUrlTree(['/login'], {
    queryParams: { redirect: state.url },
  });
};

export const guestOnlyGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  const router = inject(Router);

  if (session.isAuthenticated()) {
    return router.createUrlTree(['/profile']);
  }

  return true;
};

export const riderAuthGuard: CanActivateFn = (_route, state) => {
  const session = inject(SessionService);
  const router = inject(Router);

  if (!session.isAuthenticated()) {
    return router.createUrlTree(['/login'], {
      queryParams: { redirect: state.url },
    });
  }

  const token = session.token();
  const payload = token ? decodeJwtPayload(token) : null;
  const role = typeof payload?.['role'] === 'string' ? payload['role'].toLowerCase() : '';
  const isStaff = payload?.['is_staff'] === true || payload?.['is_superuser'] === true;

  if (role === 'rider' || role === 'staff' || isStaff) {
    return true;
  }

  return router.createUrlTree(['/login'], {
    queryParams: { redirect: state.url },
  });
};
