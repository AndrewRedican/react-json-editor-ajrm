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

/**
 * The texts of one language: the names of symbols and types, and the messages the editor
 * shows for a mistake. A message may hold placeholders in braces, which the editor fills in.
 * The shape is the English locale's; every locale has the same keys.
 */
export interface Locale {
  format: string;
  symbols: {
    colon: string;
    comma: string;
    semicolon: string;
    slash: string;
    backslash: string;
    brackets: {
      round: string;
      square: string;
      curly: string;
      angle: string;
    };
    period: string;
    quotes: {
      single: string;
      double: string;
      grave: string;
    };
    space: string;
    ampersand: string;
    asterisk: string;
    at: string;
    equals: string;
    hash: string;
    percent: string;
    plus: string;
    minus: string;
    dash: string;
    hyphen: string;
    tilde: string;
    underscore: string;
    bar: string;
  };
  types: {
    key: string;
    value: string;
    number: string;
    string: string;
    primitive: string;
    boolean: string;
    character: string;
    integer: string;
    array: string;
    float: string;
  };
  invalidToken: {
    tokenSequence: {
      prohibited: string;
      permitted: string;
    };
    termSequence: {
      prohibited: string;
      permitted: string;
    };
    double: string;
    useInstead: string;
    unexpected: string;
  };
  brace: {
    curly: {
      missingOpen: string;
      missingClose: string;
      cannotWrap: string;
    };
    square: {
      missingOpen: string;
      missingClose: string;
      cannotWrap: string;
    };
  };
  string: {
    missingOpen: string;
    missingClose: string;
    mustBeWrappedByQuotes: string;
    nonAlphanumeric: string;
    unexpectedKey: string;
  };
  key: {
    numberAndLetterMissingQuotes: string;
    spaceMissingQuotes: string;
    unexpectedString: string;
  };
  noTrailingOrLeadingComma: string;
}
