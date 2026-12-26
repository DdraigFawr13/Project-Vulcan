// The restless dead (P8 Slice 7 part 2, V-434 q5): content host.json, see
// src/content/schemas-host.ts for what each field means.
export interface HostDef {
  nights: number;
  night: { from: number; to: number };
  near: number;
  weapon: string;
  strike: number;
  dread: string;
  paths: readonly string[];
  ends: readonly string[];
  words: Readonly<Record<string, string>>;
}

export interface HostDefs {
  host: HostDef;
}
