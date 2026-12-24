// The wire shapes of the valley's purpose (Phase 8P Slice 5): the founding promise as it stands and
// the season's aim, taken or on offer. Every word is the worker's.

/** An aim waiting to be backed. */
export interface AimOfferView {
  id: string;
  name: string;
  /** "12 herbs are left, and they grow only till the harvest month. Herbs at Plenty." */
  says: string;
  /** Its picture, a file of public/art/ui. */
  art: string;
  why: number;
}

export interface PurposeView {
  promise?: {
    /** "“Every wrong is answered.”" */
    name: string;
    /** "Skafar asked it", and who holds the valley to it since. */
    asked: string;
    so: string;
    broken: boolean;
    /** What breaks it, and when it is judged. */
    note: string;
    why: number;
  };
  aim?: { name: string; since: string; now: string; back: string; why: number };
  /** Up to three at a season's turn, for two weeks. */
  offers?: { head: string; body: string; list: AimOfferView[] };
}
