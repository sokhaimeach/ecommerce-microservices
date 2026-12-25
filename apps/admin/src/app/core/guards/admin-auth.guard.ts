import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AdminAuthService } from '../services/admin-auth.service';
import { AdminSessionService } from '../services/admin-session.service';

export const adminGuard: CanActivateFn = async () => {
  const session = inject(AdminSessionService);
  const auth = inject(AdminAuthService);
  const router = inject(Router);

  if (!session.isAuthenticated()) {
    return router.createUrlTree(['/login']);
  }

  const verified = await auth.verifyCurrentSession();
  return verified ? true : router.createUrlTree(['/login']);
};

export const guestAdminGuard: CanActivateFn = async () => {
  const session = inject(AdminSessionService);
  const auth = inject(AdminAuthService);
  const router = inject(Router);

  if (!session.isAuthenticated()) {
    return true;
  }

  const verified = await auth.verifyCurrentSession();
  return verified ? router.createUrlTree(['/']) : true;
};
