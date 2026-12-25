/*
 * Checked by `npm run typecheck`, never run: the types of the component say what consumers
 * rely on. Its properties accept everything the community typings accept, every property is
 * optional, and the keys of the state and of the content values are the documented ones.
 */
import * as React from 'react';
import JSONInput from '../../src/index';
import { ContentValues, JSONInputProperties, JSONInputState, Locale } from '../../src/types';

/** The properties as `@types/react-json-editor-ajrm` 2.5.6 declares them. */
interface CommunityProperties {
  locale: Locale;
  id?: string | undefined;
  placeholder?: any;
  reset?: boolean | undefined;
  viewOnly?: boolean | undefined;
  onChange?: any;
  onBlur?: any;
  confirmGood?: boolean | undefined;
  height?: string | undefined;
  width?: string | undefined;
  onKeyPressUpdate?: boolean | undefined;
  waitAfterKeyPress?: number | undefined;
  modifyErrorText?: ((errorReason: string) => string) | undefined;
  error?:
    | {
        reason?: string | undefined;
        line?: number | undefined;
        theme?: string | undefined;
      }
    | undefined;
  colors?:
    | {
        default?: string | undefined;
        background?: string | undefined;
        background_warning?: string | undefined;
        string?: string | undefined;
        number?: string | undefined;
        colon?: string | undefined;
        keys?: string | undefined;
        keys_whiteSpace?: string | undefined;
        primitive?: string | undefined;
      }
    | undefined;
  style?:
    | {
        outerBox?: any;
        container?: any;
        warningBox?: any;
        errorMessage?: any;
        body?: any;
        labelColumn?: any;
        labels?: any;
        contentBox?: any;
      }
    | undefined;
  theme?: string | undefined;
}

/** True when the two types are each assignable to the other. */
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

/** Whatever the community typings accept, the component's own properties accept. */
export const accepted: JSONInputProperties = {} as CommunityProperties;

/** The component has no property the community typings lack, and lacks none they have. */
export const propertyNames: Same<keyof JSONInputProperties, keyof CommunityProperties> = true;

/** Every property is optional, `locale` included. */
export const bare = React.createElement(JSONInput, {});

/** A program that compiles against the community typings today. */
export const used = React.createElement(JSONInput, {
  locale: {} as Locale,
  id: 'editor',
  placeholder: { a: [1, 'two', null] },
  onChange: (content: { jsObject: { a: number }; error: boolean }) => content,
  onBlur: () => undefined,
  error: { reason: 'wrong', line: 2, theme: 'dark' },
  colors: { default: '#fff', background: '#000' },
  style: { outerBox: { border: '1px solid' }, body: { fontSize: 12 as number | string } },
  theme: 'light_mitsuketa_tribute'
});

/** The keys of the state, which applications read through a ref. */
export const stateKeys: Same<
  keyof JSONInputState,
  'prevPlaceholder' | 'markupText' | 'plainText' | 'json' | 'jsObject' | 'lines' | 'error'
> = true;

/** The keys of the object given to `onChange` and `onBlur`. */
export const contentKeys: Same<
  keyof ContentValues,
  'plainText' | 'markupText' | 'json' | 'jsObject' | 'lines' | 'error'
> = true;

/** The state of an instance has the declared shape. */
export const state: JSONInputState = new JSONInput({}).state;
