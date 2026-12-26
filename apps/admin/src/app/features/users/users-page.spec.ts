import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { AdminSessionService } from '../../core/services/admin-session.service';
import { UsersPageComponent } from './users-page';

describe('UsersPageComponent', () => {
  let httpMock: HttpTestingController;
  let session: AdminSessionService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UsersPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
    session = TestBed.inject(AdminSessionService);
  });

  afterEach(() => {
    session.clearSession();
    httpMock.verify();
  });

  it('enforces read-only UI guard when logged-in staff user is not a superuser', async () => {
    session.setSession(
      {
        id: 20,
        email: 'operator@clothes.ec',
        username: 'operator',
        is_staff: true,
        is_superuser: false,
      },
      'mock-token',
    );

    const fixture = TestBed.createComponent(UsersPageComponent);
    fixture.detectChanges();

    httpMock
      .expectOne(`${environment.apiUrl}/users/admin/staff/?limit=20&offset=0`)
      .flush({
        count: 1,
        results: [
          {
            id: 21,
            email: 'rider1@clothes.ec',
            username: 'rider1',
            first_name: 'Vireak',
            last_name: 'Meas',
            phone: '+855 98 111 222',
            telegram: '',
            role: 'rider',
            is_staff: false,
            is_superuser: false,
            is_active: true,
            date_joined: '2026-12-01T00:00:00Z',
          },
        ],
      });

    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Read-only access');
    expect(host.textContent).not.toContain('Add staff / rider');
    expect(host.textContent).toContain('Superuser only');
  });

  it('enforces self-lockout protection when superuser opens their own role editor', async () => {
    session.setSession(
      {
        id: 1,
        email: 'root@clothes.ec',
        username: 'root',
        is_staff: true,
        is_superuser: true,
      },
      'mock-token',
    );

    const fixture = TestBed.createComponent(UsersPageComponent);
    fixture.detectChanges();

    httpMock
      .expectOne(`${environment.apiUrl}/users/admin/staff/?limit=20&offset=0`)
      .flush({
        count: 2,
        results: [
          {
            id: 1,
            email: 'root@clothes.ec',
            username: 'root',
            first_name: 'Root',
            last_name: 'Admin',
            phone: '',
            telegram: '',
            role: 'staff',
            is_staff: true,
            is_superuser: true,
            is_active: true,
            date_joined: '2026-12-01T00:00:00Z',
          },
          {
            id: 2,
            email: 'rider2@clothes.ec',
            username: 'rider2',
            first_name: 'Bopha',
            last_name: 'Phan',
            phone: '',
            telegram: '',
            role: 'rider',
            is_staff: false,
            is_superuser: false,
            is_active: true,
            date_joined: '2026-12-02T00:00:00Z',
          },
        ],
      });

    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Add staff / rider');

    // Open Edit role for self (first row)
    const editButtons = Array.from(host.querySelectorAll<HTMLButtonElement>('table button')).filter(
      (b) => b.textContent?.includes('Edit role'),
    );
    expect(editButtons.length).toBe(2);
    editButtons[0].click();
    fixture.detectChanges();

    expect(host.textContent).toContain('Self-lockout protection active');
    const roleSelect = host.querySelector<HTMLSelectElement>('#edit-user-role')!;
    expect(roleSelect.disabled).toBe(true);
  });
});
