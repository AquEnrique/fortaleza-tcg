import { Directive, HostAttributeToken, HostBinding, inject } from '@angular/core';
import { cn } from '../../core/lib/utils';

/** Base classes minus the ones that conflict with the element's own. */
const withOwnClass = (base: string) => cn(base, inject(new HostAttributeToken('class'), { optional: true }));

@Directive({ selector: 'div[appCard]', standalone: true })
export class CardDirective {
  @HostBinding('class') readonly hostClass = withOwnClass('rounded-lg border bg-card text-card-foreground shadow-sm');
}

@Directive({ selector: 'div[appCardHeader]', standalone: true })
export class CardHeaderDirective {
  @HostBinding('class') readonly hostClass = withOwnClass('flex flex-col space-y-1.5 p-4 md:p-6');
}

@Directive({ selector: 'div[appCardTitle]', standalone: true })
export class CardTitleDirective {
  @HostBinding('class') readonly hostClass = withOwnClass('text-xl font-semibold leading-none tracking-tight md:text-2xl');
}

@Directive({ selector: 'div[appCardDescription]', standalone: true })
export class CardDescriptionDirective {
  @HostBinding('class') readonly hostClass = withOwnClass('text-sm text-muted-foreground');
}

@Directive({ selector: 'div[appCardContent]', standalone: true })
export class CardContentDirective {
  @HostBinding('class') readonly hostClass = withOwnClass('p-4 pt-0 md:p-6 md:pt-0');
}

@Directive({ selector: 'div[appCardFooter]', standalone: true })
export class CardFooterDirective {
  @HostBinding('class') readonly hostClass = withOwnClass('flex items-center p-4 pt-0 md:p-6 md:pt-0');
}
