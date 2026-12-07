import type { FormEvent } from 'react';
import type { ShippingAddress, ShippingMethod, ShippingOption } from '../../api/types';
import { Icon } from '../../components/Icon';
import { btn, focusRing } from '../../components/ui';
import { formatPrice } from '../../lib/formatPrice';
import { AddressFields } from './AddressFields';
import { formatEta, type AddressErrors } from './shippingAddress';

interface Props {
  address: ShippingAddress;
  onChange: (next: ShippingAddress) => void;
  errors: AddressErrors;
  /** Every method, priced by the server for this order. */
  options: ShippingOption[] | undefined;
  method: ShippingMethod;
  onMethodChange: (method: ShippingMethod) => void;
  /** Whether to keep this address in the browser for next time, and the reader's choice about it. */
  remember: boolean;
  onRememberChange: (remember: boolean) => void;
  /** The books subtotal, for the "add x for free delivery" hint. */
  itemsCents: number | undefined;
  onSubmit: () => void;
}

const METHOD_ICON: Record<ShippingMethod, string> = { standard: 'local_shipping', express: 'bolt' };

/** One delivery method as a selectable card: name, when it arrives, what it costs. */
function MethodOption({ option, selected, onSelect }: { option: ShippingOption; selected: boolean; onSelect: () => void }) {
  return (
    <label
      className={`flex items-start gap-gutter-sm px-gutter-md py-gutter-sm rounded-xl border cursor-pointer transition-colors duration-state-change ${
        selected ? 'border-light-primary bg-light-secondary-container' : 'border-light-outline-variant hover:border-light-primary'
      } has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-light-primary has-[:focus-visible]:ring-offset-2`}
    >
      <input
        type="radio"
        name="shipping-method"
        value={option.method}
        checked={selected}
        onChange={onSelect}
        className="mt-1 w-4 h-4 shrink-0 accent-light-primary cursor-pointer"
      />
      <Icon name={METHOD_ICON[option.method]} className="text-light-primary mt-0.5" />
      <span className="flex-1 min-w-0">
        <span className="block font-label text-label-lg text-light-on-surface">{option.label}</span>
        <span className="block font-body text-body-md text-light-on-surface-variant">Arrives {formatEta(option.etaDays)}</span>
      </span>
      <span className="font-label text-label-lg text-light-on-surface tabular-nums shrink-0 text-right">
        {option.cents === 0 ? (
          <>
            <span className="text-light-primary">Free</span>
            {option.fullCents > 0 && <s className="block font-body text-body-md text-light-on-surface-variant">{formatPrice(option.fullCents)}</s>}
          </>
        ) : (
          formatPrice(option.cents)
        )}
      </span>
    </label>
  );
}

/**
 * Step 2 of checkout: who the parcel is for, a number the courier can call, where it goes, and how
 * fast. The address is one free-form field, so it takes any country's way of writing one; delivery
 * prices come from the server with the quote, so this form never computes money.
 */
export function ShippingForm({
  address,
  onChange,
  errors,
  options,
  method,
  onMethodChange,
  remember,
  onRememberChange,
  itemsCents,
  onSubmit,
}: Props) {
  const standard = options?.find((o) => o.method === 'standard');
  const missingForFree =
    standard && !standard.freeApplied && standard.freeFromCents !== null && itemsCents !== undefined ? standard.freeFromCents - itemsCents : null;

  function submit(e: FormEvent) {
    e.preventDefault();
    onSubmit();
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-gutter-md" noValidate>
      <fieldset className="flex flex-col gap-gutter-sm">
        <legend className="sr-only">Delivery address</legend>
        <AddressFields address={address} onChange={onChange} errors={errors} />
        <p className="font-body text-body-md text-light-on-surface-variant">We deliver within Germany.</p>
        <label className="flex items-start gap-gutter-sm pt-gutter-xs cursor-pointer">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => onRememberChange(e.target.checked)}
            className="mt-0.5 w-5 h-5 shrink-0 accent-light-primary cursor-pointer"
          />
          <span className="font-body text-body-md text-light-on-surface">
            Save this address for next time
            <span className="block text-light-on-surface-variant">
              Kept in this browser only. You can see and delete it on <span className="whitespace-nowrap">your account page</span>.
            </span>
          </span>
        </label>
      </fieldset>

      <fieldset className="flex flex-col gap-gutter-sm pt-gutter-xs">
        <legend className="font-headline text-headline-sm text-light-on-surface pb-gutter-xs">Delivery options</legend>
        {options ? (
          options.map((o) => <MethodOption key={o.method} option={o} selected={o.method === method} onSelect={() => onMethodChange(o.method)} />)
        ) : (
          <p className="font-body text-body-md text-light-on-surface-variant">Loading delivery options…</p>
        )}
        {missingForFree !== null && missingForFree > 0 && (
          <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
            Add {formatPrice(missingForFree)} more for free standard delivery.
          </p>
        )}
        <p className="font-body text-body-md text-light-on-surface-variant">
          Book prices are fixed by German law (Buchpreisbindung), so we pass savings on as free delivery instead of discounts.
        </p>
      </fieldset>

      <button type="submit" className={`${btn.primary} w-full ${focusRing}`}>
        Continue to payment
      </button>
    </form>
  );
}
