import type { SignTypeSlug } from "./sign-types";
import {
  LIGHTING_OPTIONS,
  MATERIAL_OPTIONS,
  MOUNT_OPTIONS,
  PLACE_OPTIONS,
} from "./quote-schema";

/** Shared field catalogs for customize screens + quote validation. */

export const FONT_STYLES = [
  "sans",
  "serif",
  "script",
  "condensed",
  "match_logo",
] as const;

export const FONT_STYLE_LABELS: Record<(typeof FONT_STYLES)[number], string> = {
  sans: "Bold sans",
  serif: "Classic serif",
  script: "Script",
  condensed: "Condensed",
  match_logo: "Match our logo",
};

export const FACE_MATERIALS = [
  "acrylic",
  "aluminum",
  "stainless",
  "pvc",
] as const;

export const HALO_TEMPS = ["2700k", "3000k", "4000k", "6500k"] as const;

export const BASE_MATERIALS = [
  "stone",
  "brick",
  "concrete",
  "metal",
] as const;

export const BRACKET_STYLES = [
  "flush",
  "standoff",
  "decorative",
] as const;

export const VINYL_TYPES = [
  "cut",
  "perforated",
  "frosted",
] as const;

export type CustomizeField =
  | { kind: "text"; key: string; label: string; placeholder?: string }
  | {
      kind: "select";
      key: string;
      label: string;
      options: readonly { value: string; label: string }[];
    }
  | {
      kind: "tiles";
      key: string;
      label: string;
      options: readonly { value: string; label: string }[];
    }
  | { kind: "number"; key: string; label: string; min?: number; max?: number }
  | { kind: "size"; keys: ["width", "height"] | ["width", "height", "depth"]; label: string }
  | { kind: "checkbox"; key: string; label: string };

function opts(
  values: readonly string[],
  labels?: Record<string, string>,
): { value: string; label: string }[] {
  return values.map((value) => ({
    value,
    label: labels?.[value] ?? value.replace(/_/g, " "),
  }));
}

const LIGHT_LABELS: Record<(typeof LIGHTING_OPTIONS)[number], string> = {
  none: "None",
  internal: "Face lit",
  halo: "Halo",
  external: "External",
};

const PLACE_LABELS: Record<(typeof PLACE_OPTIONS)[number], string> = {
  exterior: "Exterior",
  interior: "Interior",
};

const COMMON_TAIL: CustomizeField[] = [
  {
    kind: "number",
    key: "quantity",
    label: "Quantity",
    min: 1,
    max: 99,
  },
  {
    kind: "text",
    key: "installByNote",
    label: "Install-by date (optional)",
    placeholder: "e.g. before June opening",
  },
  {
    kind: "text",
    key: "notes",
    label: "Notes",
    placeholder: "Anything else we should know",
  },
];

const BY_TYPE: Record<SignTypeSlug, CustomizeField[]> = {
  channel_letters: [
    { kind: "text", key: "copy", label: "Lettering", placeholder: "STORE NAME" },
    { kind: "text", key: "height", label: "Letter height", placeholder: "24 in" },
    {
      kind: "tiles",
      key: "fontStyle",
      label: "Font style",
      options: opts(FONT_STYLES, FONT_STYLE_LABELS),
    },
    {
      kind: "tiles",
      key: "faceMaterial",
      label: "Face material",
      options: opts(FACE_MATERIALS),
    },
    {
      kind: "tiles",
      key: "lighting",
      label: "Lighting",
      options: opts(LIGHTING_OPTIONS, LIGHT_LABELS),
    },
    {
      kind: "tiles",
      key: "letterMount",
      label: "Mounting",
      options: opts(["raceway", "flush"] as const, {
        raceway: "Raceway",
        flush: "Flush",
      }),
    },
    {
      kind: "tiles",
      key: "place",
      label: "Location",
      options: opts(PLACE_OPTIONS, PLACE_LABELS),
    },
    ...COMMON_TAIL,
  ],
  halo_lit: [
    { kind: "text", key: "copy", label: "Lettering", placeholder: "STORE NAME" },
    { kind: "text", key: "height", label: "Letter height", placeholder: "18 in" },
    {
      kind: "tiles",
      key: "faceMaterial",
      label: "Material",
      options: opts(FACE_MATERIALS),
    },
    {
      kind: "tiles",
      key: "haloTemp",
      label: "Halo color temperature",
      options: opts(HALO_TEMPS, {
        "2700k": "2700K warm",
        "3000k": "3000K soft",
        "4000k": "4000K neutral",
        "6500k": "6500K cool",
      }),
    },
    {
      kind: "tiles",
      key: "letterMount",
      label: "Standoff",
      options: opts(["flush", "standoff"] as const, {
        flush: "Flush",
        standoff: "Standoff",
      }),
    },
    ...COMMON_TAIL,
  ],
  monument: [
    {
      kind: "size",
      keys: ["width", "height"],
      label: "Overall size",
    },
    {
      kind: "tiles",
      key: "baseMaterial",
      label: "Base material",
      options: opts(BASE_MATERIALS),
    },
    {
      kind: "tiles",
      key: "faceMaterial",
      label: "Panel material",
      options: opts(FACE_MATERIALS),
    },
    {
      kind: "tiles",
      key: "lighting",
      label: "Lighting",
      options: opts(LIGHTING_OPTIONS, LIGHT_LABELS),
    },
    { kind: "text", key: "copy", label: "Text or logo notes" },
    ...COMMON_TAIL,
  ],
  pylon: [
    { kind: "text", key: "height", label: "Overall height", placeholder: "20 ft" },
    {
      kind: "size",
      keys: ["width", "height"],
      label: "Cabinet size",
    },
    {
      kind: "tiles",
      key: "faces",
      label: "Faces",
      options: [
        { value: "1", label: "1 face" },
        { value: "2", label: "2 faces" },
      ],
    },
    {
      kind: "tiles",
      key: "lighting",
      label: "Lighting",
      options: opts(LIGHTING_OPTIONS, LIGHT_LABELS),
    },
    {
      kind: "checkbox",
      key: "foundation",
      label: "Include foundation",
    },
    ...COMMON_TAIL,
  ],
  blade: [
    {
      kind: "size",
      keys: ["width", "height", "depth"],
      label: "Size",
    },
    {
      kind: "tiles",
      key: "shape",
      label: "Shape",
      options: [
        { value: "rectangle", label: "Rectangle" },
        { value: "oval", label: "Oval" },
        { value: "custom", label: "Custom" },
      ],
    },
    {
      kind: "tiles",
      key: "faceMaterial",
      label: "Material",
      options: opts(FACE_MATERIALS),
    },
    {
      kind: "tiles",
      key: "bracketStyle",
      label: "Bracket",
      options: opts(BRACKET_STYLES),
    },
    {
      kind: "tiles",
      key: "lighting",
      label: "Lighting",
      options: opts(LIGHTING_OPTIONS, LIGHT_LABELS),
    },
    ...COMMON_TAIL,
  ],
  cabinet: [
    {
      kind: "size",
      keys: ["width", "height", "depth"],
      label: "Size",
    },
    {
      kind: "tiles",
      key: "faces",
      label: "Faces",
      options: [
        { value: "1", label: "1 face" },
        { value: "2", label: "2 faces" },
      ],
    },
    {
      kind: "tiles",
      key: "lighting",
      label: "Lighting",
      options: opts(LIGHTING_OPTIONS, LIGHT_LABELS),
    },
    {
      kind: "tiles",
      key: "retainerColor",
      label: "Retainer color",
      options: [
        { value: "black", label: "Black" },
        { value: "white", label: "White" },
        { value: "bronze", label: "Bronze" },
        { value: "match", label: "Match face" },
      ],
    },
    ...COMMON_TAIL,
  ],
  dimensional: [
    { kind: "text", key: "copy", label: "Lettering", placeholder: "STORE NAME" },
    { kind: "text", key: "height", label: "Letter height", placeholder: "12 in" },
    { kind: "text", key: "depth", label: "Thickness", placeholder: "1 in" },
    {
      kind: "tiles",
      key: "faceMaterial",
      label: "Material and finish",
      options: opts(MATERIAL_OPTIONS),
    },
    {
      kind: "tiles",
      key: "letterMount",
      label: "Mounting",
      options: opts(["stud", "adhesive"] as const, {
        stud: "Stud",
        adhesive: "Adhesive",
      }),
    },
    ...COMMON_TAIL,
  ],
  window_graphics: [
    {
      kind: "size",
      keys: ["width", "height"],
      label: "Size",
    },
    {
      kind: "tiles",
      key: "vinylType",
      label: "Vinyl type",
      options: opts(VINYL_TYPES, {
        cut: "Cut vinyl",
        perforated: "Perforated",
        frosted: "Frosted",
      }),
    },
    { kind: "text", key: "copy", label: "Colors / artwork notes" },
    ...COMMON_TAIL,
  ],
  wayfinding: [
    {
      kind: "size",
      keys: ["width", "height"],
      label: "Panel size",
    },
    {
      kind: "tiles",
      key: "faceMaterial",
      label: "Material",
      options: opts(FACE_MATERIALS),
    },
    {
      kind: "number",
      key: "quantity",
      label: "Number of signs",
      min: 1,
      max: 99,
    },
    {
      kind: "tiles",
      key: "mount",
      label: "Mounting",
      options: opts(MOUNT_OPTIONS),
    },
    {
      kind: "checkbox",
      key: "ada",
      label: "ADA / Braille",
    },
    {
      kind: "text",
      key: "notes",
      label: "Notes",
      placeholder: "Anything else we should know",
    },
  ],
};

export function fieldsForSignType(slug: SignTypeSlug): CustomizeField[] {
  return BY_TYPE[slug];
}

export type CustomizeState = Record<string, string | number | boolean>;

export function defaultCustomizeState(slug: SignTypeSlug): CustomizeState {
  const state: CustomizeState = {
    copy: "",
    width: "",
    height: "",
    depth: "",
    unit: "ft",
    quantity: 1,
    lighting: "none",
    place: "exterior",
    mount: "not_sure",
    notes: "",
    installByNote: "",
  };
  for (const field of fieldsForSignType(slug)) {
    if (field.kind === "tiles" || field.kind === "select") {
      const first = field.options[0];
      if (first && state[field.key] == null) state[field.key] = first.value;
    }
    if (field.kind === "checkbox") state[field.key] = false;
  }
  return state;
}
