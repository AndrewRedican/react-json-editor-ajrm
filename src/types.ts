/*
 * The types of the package's own sources.
 *
 * This file holds types only and is not built: babel.config.js leaves it out, so the
 * published files are the ones they were. A comment on a type written inside a built file
 * would be carried into that file's output; here it can say what it has to.
 */

import type { CSSProperties } from 'react';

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

/*
 * The component: what it is given, what it keeps, and what it hands back.
 */

/**
 * The `name` attribute the editor puts on its `div` and `span` elements, and `autoComplete`
 * on the editable `span`. React writes both to the page; its typings list neither for these
 * elements, so they are added here for the sources of this package only.
 */
declare module 'react' {
  interface HTMLAttributes<T> {
    name?: string;
    autoComplete?: string;
  }
}

/**
 * The mistake the tokeniser found: the index of the token it stopped at, the line that token
 * is on, and a sentence in the language of the locale. A type alias and not an interface, so
 * that it can be given to `format` as its arguments.
 */
export type TokenError = {
  token: number;
  line: number;
  reason: string;
};

/**
 * The `error` property: a mistake the application reports itself. The editor shows `reason`
 * and marks `line`. It never reads `theme`; the community typings (2.5.6) accept it, so a
 * program that passes it still compiles.
 */
export type CustomError = {
  reason?: string;
  line?: number;
  theme?: string;
};

/**
 * The `colors` property: the colours of the theme that the application replaces. `error` is
 * read by the editor and is missing from the community typings and from both themes.
 */
export interface ColorsProperty {
  default?: string;
  background?: string;
  background_warning?: string;
  string?: string;
  number?: string;
  colon?: string;
  keys?: string;
  keys_whiteSpace?: string;
  primitive?: string;
  error?: string;
}

/**
 * The colours the editor draws with, once the theme and the `colors` property are combined.
 * A colour is undefined when the application gave the key with no value, and `error` is
 * undefined unless the application gave it, since no theme has one.
 */
export interface EditorColors {
  default: string | undefined;
  background: string | undefined;
  background_warning: string | undefined;
  string: string | undefined;
  number: string | undefined;
  colon: string | undefined;
  keys: string | undefined;
  keys_whiteSpace: string | undefined;
  primitive: string | undefined;
  error?: string;
}

/**
 * The `style` property: an inline style for each part of the editor, spread last over the
 * editor's own. The community typings leave every member unchecked, and so does the editor:
 * whatever is given is spread. `unknown` keeps every program that compiles today compiling.
 */
export interface StyleProperty {
  outerBox?: unknown;
  container?: unknown;
  warningBox?: unknown;
  errorMessage?: unknown;
  body?: unknown;
  labelColumn?: unknown;
  labels?: unknown;
  contentBox?: unknown;
}

/**
 * The styles the editor spreads over its own, once the `style` property is read: each member
 * as the editor takes it to be. A member is undefined when the application gave the key with
 * no value.
 */
export interface EditorStyle {
  outerBox: CSSProperties | undefined;
  container: CSSProperties | undefined;
  warningBox: CSSProperties | undefined;
  errorMessage: CSSProperties | undefined;
  body: CSSProperties | undefined;
  labelColumn: CSSProperties | undefined;
  labels: CSSProperties | undefined;
  contentBox: CSSProperties | undefined;
}

/**
 * What `onChange` and `onBlur` are called with, read from the content of the editor.
 * `plainText` is the content as text, `markupText` the HTML the editor renders, `json` the
 * strict JSON, `jsObject` the parsed value (undefined while there is a mistake), `lines` one
 * more than the number of lines rendered.
 */
export interface ContentValues {
  plainText: string;
  markupText: string;
  json: string;
  jsObject: unknown;
  lines: number;
  error: TokenError | false;
}

/** A function the editor calls with the content values. */
export type ContentHandler = (content: ContentValues) => void;

/**
 * The properties of the component. All are optional when the editor runs.
 *
 * `placeholder`, `onChange` and `onBlur` are `unknown` because the community typings accept
 * anything there and the editor checks none of them before use: `placeholder` must be an
 * object or an array (anything else but null and undefined throws), and `onChange` and
 * `onBlur` are called as a ContentHandler.
 */
export interface JSONInputProperties {
  locale?: Locale;
  id?: string;
  placeholder?: unknown;
  reset?: boolean;
  viewOnly?: boolean;
  onChange?: unknown;
  onBlur?: unknown;
  confirmGood?: boolean;
  height?: string;
  width?: string;
  onKeyPressUpdate?: boolean;
  waitAfterKeyPress?: number;
  modifyErrorText?: (errorReason: string) => string;
  error?: CustomError;
  colors?: ColorsProperty;
  style?: StyleProperty;
  theme?: string;
}

/**
 * The state of the component, which applications read through a ref.
 *
 * After a placeholder is rendered, `plainText` and `error` are undefined (the editor reads
 * two values the placeholder's tokens do not have) and `json` and `jsObject` keep what they
 * had. `lines` is false until the first render of content.
 */
export interface JSONInputState {
  prevPlaceholder: unknown;
  markupText: string;
  plainText: string | undefined;
  json: string;
  jsObject: unknown;
  lines: number | false;
  error: TokenError | false | undefined;
}

/**
 * How many characters are still to be passed over while the caret is put back: counted down
 * node by node until the node the caret belongs in is reached.
 */
export interface CharacterCount {
  count: number;
}

/**
 * The type `T`, written where a declaration that nothing reads has to be named.
 *
 * The sources declare a few values and never read them (`Dead` is `typeof` one of them).
 * Removing a declaration would change the published files, and the type check refuses a
 * local or a parameter that nothing reads, so each is named in the type of a neighbour,
 * where `Unread<T, typeof it>` means `T` and nothing else. Every use marks dead code.
 */
export type Unread<T, Dead> = Dead extends never ? T : T;

/**
 * An object or an array read by its keys. The comparison of two placeholders and the search
 * of the error helpers walk both alike; they are the package's own copies of what they once
 * imported from `mitsuketa`, which is a CommonJS file in `es/` too.
 */
export interface Keyed {
  [key: string]: unknown;
}

/*
 * The tokeniser, reading the content of the editor.
 */

/** The kinds of token the editor colours by looking the kind up in its colours. */
export type ColouredTokenType = 'string' | 'number' | 'primitive' | 'error';

/** What `newSpan` needs of a token to write its `span`. */
export interface SpanToken {
  type: string;
  string: string;
}

/**
 * A `span` the editor rendered for a token, read back from the page. It carries the kind of
 * the token in a `type` attribute. A `span` from anywhere else (pasted HTML) has none, and
 * reading it throws.
 */
export interface TokenSpan extends HTMLSpanElement {
  attributes: NamedNodeMap & { type: Attr };
}

/**
 * A piece of text with a kind that is still a guess: what a node of the content held
 * ('unknown' unless it was a token's `span`), or a quark, whose kind is a prefix, a hyphen
 * and a QuarkKind.
 */
export interface RawToken {
  string: string;
  type: string;
}

/** The kinds of quark: the runs of characters a text is first cut into. */
export type QuarkKind = 'string' | 'number' | 'symbol' | 'space' | 'delimiter';

/**
 * What `quarkize` keeps while it cuts a text: the kind of the run it is in (false between
 * runs), the characters of that run under the name of its kind, and the quarks so far.
 */
export interface QuarkBuffer {
  active: QuarkKind | false;
  string: string;
  number: string;
  symbol: string;
  space: string;
  delimiter: string;
  quarks: RawToken[];
}

/** A quark with its prefix removed and the kinds it may turn out to be instead. */
export interface FallbackToken {
  string: string;
  length: number;
  type: string;
  fallback: string[];
}

/** The kinds a token has once the tokeniser has read it in its place. */
export type TokenType =
  | 'space'
  | 'linebreak'
  | 'symbol'
  | 'colon'
  | 'key'
  | 'string'
  | 'number'
  | 'primitive'
  | 'delimiter'
  | 'error';

/** A token whose kind was decided from the brackets and quotes open around it. */
export interface NormalToken {
  type: TokenType;
  string: string;
}

/**
 * Neighbouring tokens of one kind joined into one, with the indexes of the tokens it was
 * made of. The tokeniser sets `type` to 'error' on the token it stops at.
 */
export interface MergedToken {
  string: string;
  type: TokenType;
  tokens: number[];
}

/**
 * Where the tokeniser is while it walks the tokens: the brackets open, the quote that
 * opened the string it is in (false outside a string), and whether a value is expected.
 */
export interface BracketState {
  brackets: string[];
  stringOpen: string | false;
  isValue: boolean;
}

/** A bracket the tokeniser met: the index of its token, its line, and the bracket. */
export interface BracketPosition {
  i: number;
  line: number;
  string: string;
}

/** What the tokeniser collects while it reads the content of the editor. */
export interface ContentBuffer {
  tokens_unknown: RawToken[];
  tokens_proto: RawToken[];
  tokens_split: RawToken[];
  tokens_fallback: FallbackToken[];
  tokens_normalize: NormalToken[];
  tokens_merge: MergedToken[];
  tokens_plainText: string;
  indented: string;
  json: string;
  jsObject: unknown;
  markup: string;
}

/** What `tokenize` gives for the content of the editor. */
export interface ContentTokens {
  tokens: MergedToken[];
  noSpaces: string;
  indented: string;
  json: string;
  jsObject: unknown;
  markup: string;
  lines: number;
  error: TokenError | false;
}

/*
 * The tokeniser, reading a placeholder.
 */

/** The kinds of token in a placeholder; empty for a token the tokeniser did not recognise. */
export type PlaceholderTokenType = '' | 'symbol' | 'primitive' | 'string' | 'key' | 'number';

/** The value of a token of a placeholder: its text, or what a number or primitive stands for. */
export type PlaceholderValue = string | number | boolean | null | undefined;

/** A token of a placeholder: its kind, its text, its value, and how deep it is nested. */
export interface PlaceholderToken {
  type: PlaceholderTokenType;
  string: string;
  value: PlaceholderValue;
  depth: number;
}

/** What the tokeniser keeps while it cuts the JSON text of a placeholder into strings. */
export interface PlaceholderBuffer {
  inputText: string;
  position: number;
  currentChar: string;
  tokenPrimary: string;
  tokenSecondary: string;
  brackets: string[];
  isValue: boolean;
  stringOpen: string | false;
  stringStart: number;
  tokens: string[];
}

/** What the tokeniser keeps while it gives each string of a placeholder its kind. */
export interface PlaceholderState {
  brackets: string[];
  isValue: boolean;
  tokens: PlaceholderToken[];
}

/**
 * What `tokenize` gives for a placeholder. It has no `indentation` and no `error`;
 * `showPlaceholder` reads both, which is why the state holds undefined for `plainText` and
 * `error` after a placeholder is rendered. They are declared here as never set.
 */
export interface PlaceholderTokens {
  tokens: PlaceholderToken[];
  noSpaces: string;
  indented: string;
  json: string;
  jsObject: object;
  markup: string;
  lines: number;
  indentation?: undefined;
  error?: undefined;
}

/**
 * Everything `tokenize` can give: nothing for a value that is not an object (it logs
 * instead), an empty string for an editor with no content, and otherwise the tokens of the
 * content or of the placeholder.
 */
export type Tokenization = void | '' | ContentTokens | PlaceholderTokens;
