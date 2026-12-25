import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { StorefrontShellComponent } from './shared/components/storefront-shell/storefront-shell';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, StorefrontShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-storefront-shell>
      <router-outlet />
    </app-storefront-shell>
  `,
})
export class App {}
