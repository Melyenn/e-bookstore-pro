import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { useToast } from '../../components/Toast';
import { btn, card, focusRing } from '../../components/ui';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { useAuth } from '../auth/AuthContext';
import { AddressFields } from '../checkout/AddressFields';
import {
  METHOD_LABELS,
  emptyAddress,
  formatAddress,
  savedDelivery,
  trimAddress,
  validateAddress,
  type AddressErrors,
  type SavedDelivery,
} from '../checkout/shippingAddress';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={`${card} p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md`} aria-labelledby={`${title.replace(/\s+/g, '-').toLowerCase()}-title`}>
      <h2 id={`${title.replace(/\s+/g, '-').toLowerCase()}-title`} className="font-headline text-headline-sm text-light-on-surface">
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * /account — what the shop knows about the reader in this browser. Today that is one thing: the
 * delivery address they asked us to keep at checkout, which they can read, change or delete here.
 */
export function AccountPage() {
  useDocumentTitle('Your account');
  const { user, signOut } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [saved, setSaved] = useState<SavedDelivery>(() => savedDelivery.get(user?.id));
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() => saved.address ?? emptyAddress());
  const [errors, setErrors] = useState<AddressErrors>({});

  function startEditing() {
    setDraft(saved.address ?? emptyAddress());
    setErrors({});
    setEditing(true);
  }

  function save() {
    const next = validateAddress(draft);
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    const address = trimAddress(draft);
    savedDelivery.save(user?.id, { address, method: saved.method ?? 'standard' });
    setSaved(savedDelivery.get(user?.id));
    setEditing(false);
    toast({ message: 'Delivery address saved.' });
  }

  function remove() {
    savedDelivery.clear(user?.id);
    setSaved(savedDelivery.get(user?.id));
    setEditing(false);
    toast({ message: 'Delivery address deleted.' });
  }

  return (
    <div className="max-w-page w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-lg md:py-section flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-xs pb-gutter-md border-b border-light-divider">
        <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface">Your account</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">{user?.email}</p>
      </div>

      <Section title="Delivery address">
        {editing ? (
          <>
            <div className="flex flex-col gap-gutter-sm">
              <AddressFields address={draft} onChange={setDraft} errors={errors} idPrefix="account" />
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-gutter-sm">
              <button type="button" className={btn.secondary} onClick={() => setEditing(false)}>
                Cancel
              </button>
              <button type="button" className={btn.primary} onClick={save}>
                Save address
              </button>
            </div>
          </>
        ) : saved.address ? (
          <>
            <p className="flex items-start gap-gutter-sm font-body text-body-md text-light-on-surface">
              <Icon name="location_on" className="text-light-primary shrink-0 mt-0.5" />
              <span>
                {formatAddress(saved.address)}
                <span className="block text-light-on-surface-variant">
                  Preferred delivery: {METHOD_LABELS[saved.method ?? 'standard']}
                </span>
              </span>
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Kept in this browser so checkout is filled in for you. It is not stored on our servers — only the orders you place keep a copy.
            </p>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-gutter-sm">
              <button type="button" className={btn.secondary} onClick={remove}>
                <Icon name="close" className="text-[1.125rem]" />
                Delete address
              </button>
              <button type="button" className={btn.primary} onClick={startEditing}>
                <Icon name="edit" className="text-[1.125rem]" />
                Edit address
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {saved.remember
                ? 'Nothing saved yet. Tick “Save this address for next time” at checkout and it will show up here.'
                : 'Nothing saved — you asked us not to keep your address. Tick “Save this address for next time” at checkout to change that.'}
            </p>
            <div className="flex sm:justify-end">
              <button type="button" className={btn.primary} onClick={startEditing}>
                Add an address
              </button>
            </div>
          </>
        )}
      </Section>

      <Section title="Orders">
        <p className="font-body text-body-md text-light-on-surface-variant">
          Every order keeps the address it was sent to, so an old receipt still shows where the books went.
        </p>
        <div className="flex sm:justify-end">
          <Link to="/orders" className={`${btn.secondary} ${focusRing}`}>
            <Icon name="receipt_long" className="text-light-primary" />
            View your orders
          </Link>
        </div>
      </Section>
      <Section title="Sign out">
        <p className="font-body text-body-md text-light-on-surface-variant">
          Logging out leaves your cart and the address above on this device, ready for next time.
        </p>
        <div className="flex sm:justify-end">
          <button
            type="button"
            className={btn.secondary}
            onClick={async () => {
              await signOut();
              toast({ message: 'You have been logged out.' });
              navigate('/');
            }}
          >
            <Icon name="logout" />
            Log out
          </button>
        </div>
      </Section>

    </div>
  );
}
