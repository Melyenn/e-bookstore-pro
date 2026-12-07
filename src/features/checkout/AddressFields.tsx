import type { ReactNode } from 'react';
import type { ShippingAddress } from '../../api/types';
import { input, inputInvalid } from '../../components/ui';
import { digitsOnly, type AddressErrors, type AddressField } from './shippingAddress';

export function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-label text-label-md text-light-on-surface">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="font-body text-body-md text-light-error">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="font-body text-body-md text-light-on-surface-variant">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

/**
 * The three fields a parcel needs: a name and an address as free text, and a phone number of
 * digits. Shared by checkout and the account page so both validate and look identical.
 */
export function AddressFields({
  address,
  onChange,
  errors,
  idPrefix = 'ship',
}: {
  address: ShippingAddress;
  onChange: (next: ShippingAddress) => void;
  errors: AddressErrors;
  /** Keeps ids unique when a page shows this twice. */
  idPrefix?: string;
}) {
  const id = (field: string) => `${idPrefix}-${field}`;
  const fieldProps = (field: AddressField, suffix: string) => ({
    id: id(suffix),
    value: address[field],
    onChange: (e: { target: { value: string } }) => onChange({ ...address, [field]: e.target.value }),
    className: `${input} ${errors[field] ? inputInvalid : ''}`,
    'aria-invalid': errors[field] ? (true as const) : undefined,
    'aria-describedby': errors[field] ? `${id(suffix)}-error` : undefined,
  });

  return (
    <>
      <Field id={id('name')} label="Full name" error={errors.fullName}>
        <input {...fieldProps('fullName', 'name')} autoComplete="shipping name" placeholder="Mary" required />
      </Field>
      <Field id={id('phone')} label="Phone number" error={errors.phone} hint="So the courier can reach you about the parcel.">
        <input
          {...fieldProps('phone', 'phone')}
          // Digits only: anything else is dropped as it is typed or pasted.
          onChange={(e) => onChange({ ...address, phone: digitsOnly(e.target.value) })}
          type="tel"
          inputMode="numeric"
          autoComplete="shipping tel"
          placeholder="0123456789"
          required
        />
      </Field>
      <Field id={id('address')} label="Address" error={errors.address} hint="Street and number, ward or district, and city.">
        <textarea
          {...fieldProps('address', 'address')}
          rows={3}
          autoComplete="shipping street-address"
          placeholder={'123 Nguyen Hue, Phuong Ben Nghe\nQuan 1, TP. Ho Chi Minh'}
          required
        />
      </Field>
    </>
  );
}
