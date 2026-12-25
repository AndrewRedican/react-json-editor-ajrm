/*
 * The types of the package's own sources.
 *
 * This file holds types only and is not built: babel.config.js leaves it out, so the
 * published files are the ones they were. A comment on a type written inside a built file
 * would be carried into that file's output; here it can say what it has to.
 */

/** The colours of one theme, by the kind of token each is given to. */
export interface Theme {
  default: string;
  background: string;
  background_warning: string;
  string: string;
  number: string;
  colon: string;
  keys: string;
  keys_whiteSpace: string;
  primitive: string;
}

/** The themes that come with the editor, by name. */
export interface Themes {
  dark_vscode_tribute: Theme;
  light_mitsuketa_tribute: Theme;
}
