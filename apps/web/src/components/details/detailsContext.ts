import { createContext, useContext, type MouseEvent } from 'react';

/** Opens an application's details. `from` gets focus back when they close. */
export type OpenDetails = (id: string, from?: Element | null) => void;

export const DetailsContext = createContext<OpenDetails | null>(null);

/** Null outside a DetailsProvider: rows then simply don't open details. */
export const useOpenDetails = (): OpenDetails | null => useContext(DetailsContext);

// Clicks on these keep their own meaning: the posting link, the ⋯ menu, buttons, a panel's fields.
const OWN_CLICK = 'a, button, input, select, textarea, label, [role="menu"], [role="dialog"]';

/**
 * Click handler for a row or card: opens its details, unless the click was on something that
 * does its own thing, or the user was selecting text to copy.
 */
export function detailsClick(open: OpenDetails | null, id: string) {
  return (e: MouseEvent<HTMLElement>) => {
    if (!open || e.defaultPrevented || e.button !== 0) return;
    if ((e.target as Element).closest(OWN_CLICK)) return;
    if (window.getSelection()?.toString()) return;
    open(id);
  };
}
