import type { BookSort } from '../../api/books';
import { ChoiceMenu } from '../../components/ChoiceMenu';
import { Icon } from '../../components/Icon';
import { focusRing } from '../../components/ui';

/** Phones: the sort picker as a ▼ icon button whose menu opens right under it. */
export function SortMenu({
  value,
  options,
  onChange,
  isDefault,
}: {
  value: BookSort;
  options: { value: BookSort; label: string }[];
  onChange: (v: BookSort) => void;
  /** False → a dot on the button shows that a non-default order is on. */
  isDefault: boolean;
}) {
  const current = options.find((o) => o.value === value)?.label ?? '';
  return (
    <ChoiceMenu
      value={value}
      options={options}
      onChange={onChange}
      heading="Sort by"
      triggerLabel={`Sort by: ${current}`}
      triggerClassName={`relative inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:border-light-primary ${focusRing}`}
    >
      {(open) => (
        <>
          <Icon name="arrow_drop_down" className={`text-[2rem] transition-transform duration-state-change ${open ? 'rotate-180' : ''}`} />
          {!isDefault && <span aria-hidden="true" className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-light-primary" />}
        </>
      )}
    </ChoiceMenu>
  );
}
