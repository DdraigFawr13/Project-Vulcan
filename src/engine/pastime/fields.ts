// The person fields a pastime keeps (6U Slice 2, V-273).
export const PASTIME_FIELDS = {
  /** Their two favourite pastimes, `a,b` (pastimes.json kinds), drawn once; '' until then. */
  favs: 'text',
  /** For each favourite, the trait or memory that chose it, `restless,grief`. */
  favWhy: 'text',
  /** The pastime of the spell under way ('' none, `rest` a spell taking it easy). */
  pastime: 'text',
  /** The tick the spell ends. */
  pastUntil: 'int',
  /** The spell's target: a herd, field, friend or water tile + 1; for a walk 1 once turned home. */
  pastAt: 'int',
  /** Minutes to the next catch. */
  pastWork: 'int',
  /** Minutes whittled towards the next carving. */
  carved: 'int',
  /** Each kind taken up with its line, and each first catch made: `fish@812,first:fish`. */
  pastDone: 'text',
  /** Their line taking up the pastime under way, which what it leaves cites. */
  pastLine: 'event',
} as const;
