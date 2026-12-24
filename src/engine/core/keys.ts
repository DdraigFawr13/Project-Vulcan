// State keys that name a row, such as `bell12`: some are read for every person every minute, and
// making the text each time costs more than looking it up. `keyed('bell')` keeps each one it makes.

/** The key `prefix` followed by a row's id, made once for each id. */
export function keyed(prefix: string): (id: number) => string {
  const made = new Map<number, string>();
  return (id) => {
    let key = made.get(id);
    if (key === undefined) made.set(id, (key = `${prefix}${id}`));
    return key;
  };
}
