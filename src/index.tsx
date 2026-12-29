import React, { Component }   from 'react';
import themes                 from './themes.js';
import err                    from './err.js';
import { format }             from './locale/index.js';
import defaultLocale          from './locale/en.js';
import {
    BracketPosition,
    BracketState,
    CharacterCount,
    ColouredTokenType,
    ContentBuffer,
    ContentHandler,
    ContentTokens,
    EditorColors,
    EditorStyle,
    FallbackToken,
    JSONInputProperties,
    JSONInputState,
    Keyed,
    MergedToken,
    NormalToken,
    PlaceholderBuffer,
    PlaceholderState,
    PlaceholderToken,
    PlaceholderTokens,
    PlaceholderTokenType,
    PlaceholderValue,
    QuarkBuffer,
    QuarkKind,
    SpanToken,
    Themes,
    TokenError,
    Tokenization,
    TokenSpan,
    TokenType,
    Unread
} from './types';

function getType(identity: unknown){
    if(identity === null) return 'null';
    const it = typeof identity;
    if(it === 'object') if(Array.isArray(identity)) return 'array';
    return it;
}

function sameType(identityA: unknown, identityB: unknown){
    const typeA = getType(identityA); return typeA === getType(identityB) ? typeA : false;
}

function sameStructure(identityA: unknown, identityB: unknown){
    const typeMatch = sameType(identityA,identityB);
    if(typeMatch === false) return false;
    if(['array','object'].indexOf(typeMatch) > -1){
        const
            AKeys     = Object.keys(identityA as Keyed),
            BKeys     = Object.keys(identityB as Keyed),
            AKeyCount = AKeys.length,
            BKeyCount = BKeys.length;
        if(!(AKeyCount === BKeyCount)) return false;
        if(AKeyCount === 0) return true;
        for (var i = 0; i < AKeyCount; i++) {
            if(AKeys[i] !== BKeys[i]) return false;
        }
    }
    return typeMatch;
}

function identical(identityA: unknown, identityB: unknown): boolean {
    const structureMatch = sameStructure(identityA,identityB);
    if(structureMatch === false) return structureMatch;
    if(['array','object'].indexOf(structureMatch as string) === -1) return identityA === identityB;
    const Keys = Object.keys(identityA as Keyed), KeyCount = Keys.length;
    var childMatch = true;
    for(var i = 0; i < KeyCount; i++) {
        const Key = Keys[i], identicalMatch = identical((identityA as Keyed)[Key],(identityB as Keyed)[Key]);
        if(identicalMatch === false){ childMatch = identicalMatch; break; };
    }
    return childMatch;
}

function locateJsonError(text: string){
    let at = 0;
    const
        is = (set: string) => at < text.length && set.indexOf(text.charAt(at)) > -1,
        take = (set: string) => is(set) && ++at > 0,
        skip = (set: string) => {
            const from = at;
            while(is(set)) at++;
            return at > from;
        },
        word = (expected: string) => {
            for(let i = 0; i < expected.length; i++)
                if(!take(expected.charAt(i))) return false;
            return true;
        },
        number = () => {
            take('-');
            if(!take('0') && !skip('0123456789')) return false;
            if(take('.') && !skip('0123456789')) return false;
            if(take('eE')){
                take('+-');
                if(!skip('0123456789')) return false;
            }
            return true;
        },
        string = () => {
            at++;
            while(at < text.length){
                if(take('"')) return true;
                if(text.charAt(at) < ' ') return false;
                if(take('\\')){
                    if(take('u')){
                        for(let i = 0; i < 4; i++)
                            if(!take('0123456789abcdefABCDEF')) return false;
                        continue;
                    }
                    if(!is('"\\/bfnrt')) return false;
                }
                at++;
            }
            return false;
        },
        value = (): boolean => {
            skip(' \t\n\r');
            if(is('"')) return string();
            const open = text.charAt(at);
            if(take('{[')){
                const close = open === '{' ? '}' : ']';
                skip(' \t\n\r');
                if(take(close)) return true;
                do{
                    if(open === '{'){
                        skip(' \t\n\r');
                        if(!is('"') || !string()) return false;
                        skip(' \t\n\r');
                        if(!take(':')) return false;
                    }
                    if(!value()) return false;
                    skip(' \t\n\r');
                    if(take(close)) return true;
                }
                while(take(','));
                return false;
            }
            if(is('t')) return word('true');
            if(is('f')) return word('false');
            if(is('n')) return word('null');
            return number();
        };
    if(value()) skip(' \t\n\r');
    return at;
}

function selectionOf(content: HTMLElement | null): Selection | null {
    if(!content) return null;
    return (content.ownerDocument.defaultView || window).getSelection();
}
function insertAtSelection(content: HTMLElement | null, text: string): boolean {
    const selection = selectionOf(content);
    if(!content || !selection || selection.rangeCount === 0) return false;
    const range = selection.getRangeAt(0);
    if(!content.contains(range.commonAncestorContainer)) return false;
    const
        page = content.ownerDocument,
        view = page.defaultView || window,
        node = page.createTextNode(text.replace(/\r\n?/g,'\n'));
    range.deleteContents();
    range.insertNode(node);
    range.setStart(node, node.data.length);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    let notice: Event;
    if(typeof view.InputEvent === 'function') notice = new view.InputEvent('input', { bubbles : true, inputType : 'insertText', data : text });
    else {
        notice = page.createEvent('Event');
        notice.initEvent('input', true, false);
    }
    content.dispatchEvent(notice);
    return true;
}
function textBefore(content: Node, stop: Node | null, offset: number): string {
    let text = '';
    const read = (node: Node): boolean => {
        if(node.nodeType === 3){
            const data = (node as Text).data;
            if(node === stop){ text += data.slice(0, offset); return true; }
            text += data;
            return false;
        }
        if(node.nodeName === 'BR'){
            if(node === stop) return true;
            text += '\n';
            return false;
        }
        const block = node.nodeName === 'DIV' || node.nodeName === 'P';
        if(block) text += '\n';
        const until = node === stop ? offset : node.childNodes.length;
        for(let i = 0; i < until; i++) if(read(node.childNodes[i])) return true;
        if(node === stop) return true;
        if(block) text += '\n';
        return false;
    };
    read(content);
    return text;
}
function solidTokens(text: string): number[] {
    const found: number[] = [];
    let at = 0;
    while(at < text.length){
        const char = text[at];
        if(' \u00A0\t\n\r'.indexOf(char) > -1){ at++; continue; }
        const start = at;
        if(char === '"' || char === '\''){
            at++;
            while(at < text.length && text[at] !== char){
                if(text[at] === '\\') at++;
                at++;
            }
            at = Math.min(at + 1, text.length);
        }
        else if('{}[]:,'.indexOf(char) > -1) at++;
        else while(at < text.length && ' \u00A0\t\n\r{}[]:,"\''.indexOf(text[at]) === -1) at++;
        found.push(start, at);
    }
    return found;
}
function caretIndex(before: string, after: string): number {
    const
        was    = solidTokens(before),
        now    = solidTokens(after),
        count  = was.length / 2,
        gap    = before.slice(count ? was[was.length - 1] : 0),
        quoted = (char: string) => char === '"' || char === '\'' ? 1 : 0;
    if(count && gap === ''){
        if(count > now.length / 2) return after.length;
        const
            from   = was[was.length - 2],
            start  = now[2 * count - 2],
            offset = before.length - from + quoted(after[start]) - quoted(before[from]);
        return start + Math.max(0, Math.min(offset, now[2 * count - 1] - start));
    }
    const
        from = !count ? 0 : count > now.length / 2 ? after.length : now[2 * count - 1],
        to   = count < now.length / 2 ? now[2 * count] : after.length;
    if(after.slice(from, from + gap.length) === gap) return from + gap.length;
    return gap.indexOf('\n') > -1 ? to : from;
}
function caretText(content: HTMLElement | null): string | null {
    const selection = selectionOf(content);
    if(!content || !selection || !selection.focusNode || !content.contains(selection.focusNode)) return null;
    return textBefore(content, selection.focusNode, selection.focusOffset);
}
function moveCaret(content: HTMLElement | null, before: string): void {
    const selection = selectionOf(content);
    if(!content || !selection) return;
    const range = content.ownerDocument.createRange();
    let left = caretIndex(before, textBefore(content, null, 0));
    const seek = (node: Node): boolean => {
        if(node.nodeType === 3){
            const length = (node as Text).data.length;
            if(left <= length){ range.setStart(node, left); return true; }
            left -= length;
            return false;
        }
        if(node.nodeName === 'BR'){
            if(left === 0){ range.setStartBefore(node); return true; }
            left--;
            return false;
        }
        for(let i = 0; i < node.childNodes.length; i++) if(seek(node.childNodes[i])) return true;
        return false;
    };
    if(seek(content)) range.collapse(true);
    else {
        range.selectNodeContents(content);
        range.collapse(false);
    }
    selection.removeAllRanges();
    selection.addRange(range);
}
function escapeDoubleQuotes(text: string): string {
    let escaped = '';
    for(let i = 0; i < text.length; i++){
        const char = text.charAt(i);
        if(char === '\\' && i + 1 < text.length) escaped += char + text.charAt(++i);
        else escaped += char === '"' ? '\\"' : char;
    }
    return escaped;
}
function escapeMarkup(text: string, attribute?: boolean): string {
    const escaped = text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    return attribute ? escaped.replace(/"/g,'&quot;') : escaped;
}

class JSONInput extends Component<JSONInputProperties, JSONInputState> {
    refContent: HTMLSpanElement | null;
    refLabels: HTMLSpanElement | null;
    renderCount: number;
    colors!: EditorColors;
    style!: EditorStyle;
    confirmGood!: boolean | undefined;
    totalHeight!: string;
    totalWidth!: string;
    timer?: number | false;
    updateTime: number | false;
    caret: string | null;
    composing: boolean;
    heard: (event: Event) => void;
    waitAfterKeyPress!: number;
    resetConfiguration!: boolean | undefined;
    constructor(props: JSONInputProperties){
        super(props);
        this.updateInternalProps = this.updateInternalProps .bind(this);
        this.createMarkup        = this.createMarkup        .bind(this);
        this.onClick             = this.onClick             .bind(this);
        this.onBlur              = this.onBlur              .bind(this);
        this.update              = this.update              .bind(this);
        this.getCursorPosition   = this.getCursorPosition   .bind(this);
        this.setCursorPosition   = this.setCursorPosition   .bind(this);
        this.scheduledUpdate     = this.scheduledUpdate     .bind(this);
        this.setUpdateTime       = this.setUpdateTime       .bind(this);
        this.renderLabels        = this.renderLabels        .bind(this);
        this.newSpan             = this.newSpan             .bind(this);
        this.renderErrorMessage  = this.renderErrorMessage  .bind(this);
        this.onScroll            = this.onScroll            .bind(this);
        this.showPlaceholder     = this.showPlaceholder     .bind(this);
        this.tokenize            = this.tokenize            .bind(this);
        this.onKeyPress          = this.onKeyPress          .bind(this);
        this.onKeyDown           = this.onKeyDown           .bind(this);
        this.onPaste             = this.onPaste             .bind(this);
        this.stopEvent           = this.stopEvent           .bind(this);
        this.refContent     = null;
        this.refLabels      = null;
        this.updateTime     = false;
        this.caret          = null;
        this.composing      = false;
        this.heard          = (event: Event) => {
            if(event.type === 'beforeinput' || event.type === 'drop' || event.type === 'cut'){
                if(this.props.viewOnly) event.preventDefault();
                return;
            }
            if(event.type === 'compositionstart'){ this.composing = true; return; }
            if(event.type === 'compositionend') this.composing = false;
            if(!this.composing) this.setUpdateTime();
        };
        this.updateInternalProps();
        this.renderCount         = 1;
        this.state  = {
            prevPlaceholder : '',
            markupText      : '',
            plainText       : '',
            json            : '',
            jsObject        : undefined,
            lines           : false,
            error           : false
        };
    }
    updateInternalProps(mounted?: boolean, rendering?: boolean){
        let colors = {} as EditorColors, style = {} as EditorStyle, theme = themes.dark_vscode_tribute;
        if('theme' in this.props)
        if(typeof this.props.theme === 'string')
        if(Object.prototype.hasOwnProperty.call(themes, this.props.theme))
        theme  = themes[this.props.theme as keyof Themes];
        colors = theme;
        if(this.props.colors)
            colors = {
                default            : 'default'            in this.props.colors! ? this.props.colors!.default            : colors.default,
                string             : 'string'             in this.props.colors! ? this.props.colors!.string             : colors.string,
                number             : 'number'             in this.props.colors! ? this.props.colors!.number             : colors.number,
                colon              : 'colon'              in this.props.colors! ? this.props.colors!.colon              : colors.colon,
                keys               : 'keys'               in this.props.colors! ? this.props.colors!.keys               : colors.keys,
                keys_whiteSpace    : 'keys_whiteSpace'    in this.props.colors! ? this.props.colors!.keys_whiteSpace    : colors.keys_whiteSpace,
                primitive          : 'primitive'          in this.props.colors! ? this.props.colors!.primitive          : colors.primitive,
                error              : 'error'              in this.props.colors! ? this.props.colors!.error              : colors.error,
                background         : 'background'         in this.props.colors! ? this.props.colors!.background         : colors.background,
                background_warning : 'background_warning' in this.props.colors! ? this.props.colors!.background_warning : colors.background_warning
            };
        this.colors = colors;
        if(this.props.style)
            style = {
                outerBox     : 'outerBox'     in this.props.style! ?  (this.props.style as EditorStyle).outerBox     : {},
                container    : 'container'    in this.props.style! ?  (this.props.style as EditorStyle).container    : {},
                warningBox   : 'warningBox'   in this.props.style! ?  (this.props.style as EditorStyle).warningBox   : {},
                errorMessage : 'errorMessage' in this.props.style! ?  (this.props.style as EditorStyle).errorMessage : {},
                body         : 'body'         in this.props.style! ?  (this.props.style as EditorStyle).body         : {},
                labelColumn  : 'labelColumn'  in this.props.style! ?  (this.props.style as EditorStyle).labelColumn  : {},
                labels       : 'labels'       in this.props.style! ?  (this.props.style as EditorStyle).labels       : {},
                contentBox   : 'contentBox'   in this.props.style! ?  (this.props.style as EditorStyle).contentBox   : {}
            };
        else
            style = {
                outerBox     : {},
                container    : {},
                warningBox   : {},
                errorMessage : {},
                body         : {},
                labelColumn  : {},
                labels       : {},
                contentBox   : {}
            };
        this.style = style;
        this.confirmGood = this.props.confirmGood !== undefined ? this.props.confirmGood : true;
        const
            totalHeight  = (this.props.height||'610px'),
            totalWidth   = (this.props.width||'479px');
        this.totalHeight = totalHeight;
        this.totalWidth  = totalWidth;
        if(rendering) return;
        if(this.props.onKeyPressUpdate === undefined || this.props.onKeyPressUpdate){
            if(mounted && !this.timer) this.timer = setInterval(this.scheduledUpdate,100);
        }
        else
        {
            if(this.timer){
                clearInterval(this.timer);
                this.timer = false;
            }
            this.updateTime = false;
        }
        this.waitAfterKeyPress  = this.props.waitAfterKeyPress !== undefined ? this.props.waitAfterKeyPress : 1000;
        this.resetConfiguration = 'reset' in this.props ? this.props.reset : false;
    }
    render(){
        this.updateInternalProps(false, true);
        const
            id           = this.props.id,
            markupText   = this.state.markupText,
            error        = this.props.error || this.state.error,
            colors       = this.colors,
            style        = this.style,
            confirmGood  = this.confirmGood,
            totalHeight  = this.totalHeight,
            totalWidth   = this.totalWidth,
            hasError     = !!this.props.error || (error ? 'token' in error : false);
        this.renderCount++;
        return (
            <div
                name  = 'outer-box'
                id    = {id && id + '-outer-box'}
                style = {{
                    display    : 'block',
                    overflow   : 'none',
                    height     : totalHeight,
                    width      : totalWidth,
                    margin     : 0,
                    boxSizing  : 'border-box',
                    position   : 'relative',
                    ...style.outerBox
                }}
            >
                {
                    confirmGood ?
                        <div
                            style = {{
                                opacity                  : hasError ? 0 : 1,
                                height                   : '30px',
                                width                    : '30px',
                                position                 : 'absolute',
                                top                      : 0,
                                right                    : 0,
                                transform                : 'translate(-25%,25%)',
                                pointerEvents            : 'none',
                                transitionDuration       : '0.2s',
                                transitionTimingFunction : 'cubic-bezier(0, 1, 0.5, 1)'
                            }}
                        >
                            <svg
                                height  = '30px'
                                width   = '30px'
                                viewBox = '0 0 100 100'
                            >
                                <path
                                    fillRule = 'evenodd'
                                    clipRule = 'evenodd'
                                    fill     = 'green'
                                    opacity  = '0.85'
                                    d='M39.363,79L16,55.49l11.347-11.419L39.694,56.49L72.983,23L84,34.085L39.363,79z'
                                />
                            </svg>
                        </div>
                    : void(0)
                }
                <div
                    name  = 'container'
                    id    = {id && id + '-container'}
                    style = {{
                        display    : 'block',
                        height     : totalHeight,
                        width      : totalWidth,
                        margin     : 0,
                        boxSizing  : 'border-box',
                        overflow   : 'hidden',
                        fontFamily : 'Roboto, sans-serif',
                        ...style.container
                    }}
                    onClick = { this.onClick }
                >
                    <div
                        name  = 'warning-box'
                        id    = {id && id + '-warning-box'}
                        style = {{
                            display                  : 'block',
                            overflow                 : 'hidden',
                            height                   : hasError ? '60px' : '0px',
                            width                    : '100%',
                            margin                   : 0,
                            backgroundColor          : colors.background_warning,
                            transitionDuration       : '0.2s',
                            transitionTimingFunction : 'cubic-bezier(0, 1, 0.5, 1)',
                            ...style.warningBox
                        }}
                        onClick = { this.onClick }
                    >
                        <span
                            style = {{
                                display       : 'inline-block',
                                height        : '60px',
                                width         : '60px',
                                margin        : 0,
                                boxSizing     : 'border-box',
                                overflow      : 'hidden',
                                verticalAlign : 'top',
                                pointerEvents : 'none'
                            }}
                            onClick = { this.onClick }
                        >
                            <div
                                style = {{
                                    position      : 'relative',
                                    top           : 0,
                                    left          : 0,
                                    height        : '60px',
                                    width         : '60px',
                                    margin        : 0,
                                    pointerEvents : 'none'
                                }}
                                onClick = { this.onClick }
                            >
                                <div
                                    style = {{
                                        position      : 'absolute',
                                        top           : '50%',
                                        left          : '50%',
                                        transform     : 'translate(-50%, -50%)',
                                        pointerEvents : 'none'
                                    }}
                                    onClick = { this.onClick }
                                >
                                    <svg
                                        height  = '25px'
                                        width   = '25px'
                                        viewBox = '0 0 100 100'
                                    >
                                        <path
                                            fillRule ='evenodd'
                                            clipRule ='evenodd'
                                            fill     = 'red'
                                            d        = 'M73.9,5.75c0.467-0.467,1.067-0.7,1.8-0.7c0.7,0,1.283,0.233,1.75,0.7l16.8,16.8  c0.467,0.5,0.7,1.084,0.7,1.75c0,0.733-0.233,1.334-0.7,1.801L70.35,50l23.9,23.95c0.5,0.467,0.75,1.066,0.75,1.8  c0,0.667-0.25,1.25-0.75,1.75l-16.8,16.75c-0.534,0.467-1.117,0.7-1.75,0.7s-1.233-0.233-1.8-0.7L50,70.351L26.1,94.25  c-0.567,0.467-1.167,0.7-1.8,0.7c-0.667,0-1.283-0.233-1.85-0.7L5.75,77.5C5.25,77,5,76.417,5,75.75c0-0.733,0.25-1.333,0.75-1.8  L29.65,50L5.75,26.101C5.25,25.667,5,25.066,5,24.3c0-0.666,0.25-1.25,0.75-1.75l16.8-16.8c0.467-0.467,1.05-0.7,1.75-0.7  c0.733,0,1.333,0.233,1.8,0.7L50,29.65L73.9,5.75z'
                                        />
                                    </svg>
                                </div>
                            </div>
                        </span>
                        <span
                            style = {{
                                display       : 'inline-block',
                                height        : '60px',
                                width         : 'calc(100% - 60px)',
                                margin        : 0,
                                overflow      : 'hidden',
                                verticalAlign : 'top',
                                position      : 'absolute',
                                pointerEvents : 'none'
                            }}
                            onClick = { this.onClick }
                        >
                            { this.renderErrorMessage() }
                        </span>
                    </div>
                    <div
                        name  = 'body'
                        id    = {id && id + '-body'}
                        style = {{
                            display                  : 'flex',
                            overflow                 : 'none',
                            height                   : hasError ? 'calc(100% - 60px)' : '100%',
                            width                    : '',
                            margin                   : 0,
                            resize                   : 'none',
                            fontFamily               : 'Roboto Mono, Monaco, monospace',
                            fontSize                 : '11px',
                            backgroundColor          : colors.background,
                            transitionDuration       : '0.2s',
                            transitionTimingFunction : 'cubic-bezier(0, 1, 0.5, 1)',
                            ...style.body
                        }}
                        onClick = { this.onClick }
                    >
                        <span
                            name  = 'labels'
                            id    = {id && id + '-labels'}
                            ref   = {ref => this.refLabels = ref}
                            style = {{
                                display       : 'inline-block',
                                boxSizing     : 'border-box',
                                verticalAlign : 'top',
                                height        : '100%',
                                width         : '44px',
                                margin        : 0,
                                padding       : '5px 0px 5px 10px',
                                overflow      : 'hidden',
                                color         : '#D4D4D4',
                                ...style.labelColumn
                            }}
                            onClick = { this.onClick }
                        >
                            {this.renderLabels()}
                        </span>
                        <span
                            id              = { id }
                            ref             = { ref => this.refContent = ref }
                            contentEditable = { true }
                            style = {{
                                display       : 'inline-block',
                                boxSizing     : 'border-box',
                                verticalAlign : 'top',
                                height        : '100%',
                                width         : '',
                                flex          : 1,
                                margin        : 0,
                                padding       : '5px',
                                overflowX     : 'hidden',
                                overflowY     : 'auto',
                                wordWrap      : 'break-word',
                                whiteSpace    : 'pre-line',
                                color         : '#D4D4D4',
                                outline       : 'none',
                                ...style.contentBox
                            }}
                            dangerouslySetInnerHTML = { this.createMarkup(markupText) }
                            onKeyPress     = { this.onKeyPress }
                            onKeyDown      = { this.onKeyDown }
                            onClick        = { this.onClick }
                            onBlur         = { this.onBlur }
                            onScroll       = { this.onScroll }
                            onPaste        = { this.onPaste }
                            autoComplete   = 'off'
                            autoCorrect    = 'off'
                            autoCapitalize = 'off'
                            spellCheck     = { false }
                        />
                    </div>
                </div>
            </div>
        );
    }
    renderErrorMessage(){
        const
            locale = this.props.locale || defaultLocale,
            error  = this.props.error || this.state.error,
            style  = this.style;
        if(!error) return void(0);
        return (
            <p
                style = {{
                    color          : 'red',
                    fontSize       : '12px',
                    position       : 'absolute',
                    width          : 'calc(100% - 60px)',
                    height         : '60px',
                    boxSizing      : 'border-box',
                    margin         : 0,
                    padding        : 0,
                    paddingRight   : '10px',
                    overflowWrap   : 'break-word',
                    display        : 'flex',
                    flexDirection  : 'column',
                    justifyContent : 'center',
                    ...style.errorMessage
                }}
            >
            { format(error.line ? locale.format : '{reason}', error) }
            </p>
        );
    }
    renderLabels(){
        const
            colors    = this.colors,
            style     = this.style,
            error     = this.props.error || this.state.error,
            errorLine = error ? error.line : -1,
            lines     = this.state.lines ? this.state.lines : 1;
        let
            labels    = new Array<number>(lines);
        for(var i = 0; i < lines - 1; i++) labels[i] = i + 1;
        return labels.map( number => {
            const color = number !== errorLine ? colors.default : 'red';
            return (
                <div
                    key   = {number}
                    style = {{
                        ...style.labels,
                        color : color
                    }}
                >
                    {number}
                </div>
            );
        });
    }
    createMarkup(markupText: string | undefined){
        if(markupText===undefined) return { __html: '' };
        return { __html: '' + markupText };
    }
    newSpan(i: number,token: SpanToken,depth: Unread<number, typeof i>){
        let
            colors   = this.colors,
            type     = token.type,
            string   = token.string;
        let color: string | undefined = '';
        switch(type){
            case 'string' : case 'number' : case 'primitive' : case 'error' :     color = colors[token.type as ColouredTokenType]; break;
            case 'key'    : if(string===' ') color = colors.keys_whiteSpace; else color = colors.keys;        break;
            case 'symbol' : if(string===':') color = colors.colon;           else color = colors.default;     break;
            default : color = colors.default; break;
        }
        return (
            '<span' +
                ' type="'         + escapeMarkup('' + type,true)  + '"' +
                ' value="'        + escapeMarkup(string,true)     + '"' +
                ' depth="'        + escapeMarkup('' + depth,true) + '"' +
                ' style="color:'  + escapeMarkup('' + color,true) + '"' +
            '>'                   + escapeMarkup(string)          +
            '</span>'
        );
    }
    getCursorPosition(countBR?: TokenError | false){
        /**
         * Need to deprecate countBR
         * It is used to differenciate between good markup render, and aux render when error found
         * Adjustments based on coundBR account for usage of <br> instead of <span> for linebreaks to determine acurate cursor position
         * Find a way to consolidate render styles
         */
        const isChildOf = (node: Node | null) => {
            while (node !== null) {
                if (node === this.refContent) return true;
                node = node.parentNode;
            }
            return false;
        };
        let
            selection      = window.getSelection(),
            charCount      = -1,
            linebreakCount = 0,
            node: Node | null;
        if (selection && selection.focusNode && isChildOf(selection.focusNode)) {
            node = selection.focusNode;
            charCount = selection.focusOffset;
            while (node) {
                if (node === this.refContent) break;
                if (node.previousSibling) {
                    node = node.previousSibling;
                    if(countBR) if(node.nodeName==='BR') linebreakCount++;
                    charCount += node.textContent!.length;
                } else {
                    node = node.parentNode;
                    if (node === null) break;
                }
            }
        }
        return charCount + linebreakCount;
    }
    setCursorPosition(nextPosition: number) {
        if(([false,null,undefined] as unknown[]).indexOf(nextPosition)>-1) return;
        const createRange = (node: Node, chars: CharacterCount, range?: Range): Range => {
            if (!range) {
                range = document.createRange();
                range.selectNodeContents(node);
                range.setStart(node, 0);
            }
            if (chars.count === 0) {
                range.setEnd(node, chars.count);
            } else if (node && chars.count >0) {
                if (node.nodeType === Node.TEXT_NODE) {
                    if (node.textContent!.length < chars.count) chars.count -= node.textContent!.length;
                    else { range.setEnd(node, chars.count); chars.count = 0; }
                } else
                for (var lp = 0; lp < node.childNodes.length; lp++) {
                    range = createRange(node.childNodes[lp], chars, range);
                    if (chars.count === 0) break;
                }
            }
            return range;
        };
        const setPosition = (chars: number) => {
            if (chars < 0) return;
            let
                selection = window.getSelection(),
                range     = createRange(this.refContent!, { count: chars });
            if (!range || !selection) return;
            range.collapse(false);
            selection.removeAllRanges();
            selection.addRange(range);
        };
        if(nextPosition > 0) setPosition(nextPosition);
        else this.refContent!.focus();
    }
    update(cursorOffset=0,updateCursorPosition=true){
        const
            container = this.refContent,
            data      = this.tokenize(container) as ContentTokens,
            before    = updateCursorPosition && cursorOffset === 0 ? caretText(container) : null;
        this.caret = before;
        if(this.props.onChange) (this.props.onChange as ContentHandler)({
            plainText  : data.indented,
            markupText : data.markup,
            json       : data.json,
            jsObject   : data.jsObject,
            lines      : data.lines,
            error      : data.error
        });
        let cursorPosition = this.getCursorPosition(data.error) + cursorOffset;
        this.setState({
            plainText  : data.indented,
            markupText : data.markup,
            json       : data.json,
            jsObject   : data.jsObject,
            lines      : data.lines,
            error      : data.error
        }, updateCursorPosition ? () => {
            this.caret = null;
            if(before === null) this.setCursorPosition(cursorPosition);
            else moveCaret(this.refContent, before);
        } : undefined);
        this.updateTime = false;
    }
    scheduledUpdate(){
        if('onKeyPressUpdate' in this.props) if(this.props.onKeyPressUpdate===false) return;
        const { updateTime } = this;
        if(updateTime===false) return;
        if(updateTime > new Date().getTime()) return;
        if(this.composing) return;
        this.update();
    }
    setUpdateTime(){
        if('onKeyPressUpdate' in this.props) if(this.props.onKeyPressUpdate===false) return;
        this.updateTime = new Date().getTime() + this.waitAfterKeyPress;
    }
    stopEvent(event?: React.SyntheticEvent){
        if(!event) return;
        event.preventDefault();
        event.stopPropagation();
    }
    onKeyPress(event: React.KeyboardEvent<HTMLSpanElement>){
        const ctrlOrMetaIsPressed = event.ctrlKey || event.metaKey;
        if(this.props.viewOnly && !ctrlOrMetaIsPressed) this.stopEvent(event);
        if (!ctrlOrMetaIsPressed) this.setUpdateTime();
    }
    onKeyDown(event: React.KeyboardEvent<HTMLSpanElement>){
        const viewOnly = !!this.props.viewOnly;
        const ctrlOrMetaIsPressed = event.ctrlKey || event.metaKey;

        switch(event.key){
            case 'Tab':
                this.stopEvent(event);
                if (viewOnly) break;
                (this.refContent ? this.refContent.ownerDocument : document).execCommand("insertText", false, "  ");
                this.setUpdateTime();
                break;
            case 'Backspace' : case 'Delete'     :
                if (viewOnly) this.stopEvent(event);
                this.setUpdateTime();
                break;
            case 'ArrowLeft' : case 'ArrowRight' :
            case 'ArrowUp'   : case 'ArrowDown'  :
                this.setUpdateTime();
                break;
            case 'a'         : case 'c'          :
                if (viewOnly && !ctrlOrMetaIsPressed) this.stopEvent(event);
                break;
            default :
                if (viewOnly) this.stopEvent(event);
                break;
        }
    }
    onPaste(event: React.ClipboardEvent<HTMLSpanElement>){
        if (this.props.viewOnly) {
            this.stopEvent(event);
            return;
        }
        event.preventDefault();
        var text = event.clipboardData.getData('text/plain');
        if(!insertAtSelection(this.refContent, text)) (this.refContent ? this.refContent.ownerDocument : document).execCommand('insertText', false, text);
        this.update();
    }
    onClick(){
        if('viewOnly' in this.props) if(this.props.viewOnly) return;
    }
    onBlur(){
        this.composing = false;
        if('viewOnly' in this.props) if(this.props.viewOnly) return;
        const
            container = this.refContent,
            data      = this.tokenize(container) as ContentTokens;
        if(this.props.onBlur) (this.props.onBlur as ContentHandler)({
            plainText  : data.indented,
            markupText : data.markup,
            json       : data.json,
            jsObject   : data.jsObject,
            lines      : data.lines,
            error      : data.error
        });
    }
    onScroll(event: React.UIEvent<HTMLSpanElement>){
        this.refLabels!.scrollTop = (event.target as HTMLElement).scrollTop;
    }
    componentDidUpdate(){
        this.updateInternalProps(true);
        this.showPlaceholder();
    }
    componentDidMount(){
        if(this.refContent){
            this.refContent.addEventListener('input', this.heard);
            this.refContent.addEventListener('compositionstart', this.heard);
            this.refContent.addEventListener('compositionend', this.heard);
            this.refContent.addEventListener('beforeinput', this.heard);
            this.refContent.addEventListener('drop', this.heard);
            this.refContent.addEventListener('cut', this.heard);
        }
        this.updateInternalProps(true);
        this.showPlaceholder();
    }
    componentWillUnmount(){
        if(this.refContent){
            this.refContent.removeEventListener('input', this.heard);
            this.refContent.removeEventListener('compositionstart', this.heard);
            this.refContent.removeEventListener('compositionend', this.heard);
            this.refContent.removeEventListener('beforeinput', this.heard);
            this.refContent.removeEventListener('drop', this.heard);
            this.refContent.removeEventListener('cut', this.heard);
        }
        if(this.timer) clearInterval(this.timer);
        this.timer = false;
    }
    showPlaceholder(){

        const placeholderDoesNotExist = !('placeholder' in this.props);
        if(placeholderDoesNotExist) return;

        const { placeholder } = this.props;

        const placeholderHasEmptyValues = ([undefined,null] as unknown[]).indexOf(placeholder) > -1;
        if(placeholderHasEmptyValues) return;

        const { prevPlaceholder, jsObject } = this.state;
        const { resetConfiguration } = this;

        const placeholderDataType = getType(placeholder);
        const unexpectedDataType = ['object','array'].indexOf(placeholderDataType) === -1;
        if(unexpectedDataType) err.throwError('showPlaceholder','placeholder','either an object or an array');

        const samePlaceholderValues = identical(placeholder,prevPlaceholder);

        // Component will always re-render when new placeholder value is any different from previous placeholder value.
        let componentShouldUpdate = !samePlaceholderValues;

        if(!componentShouldUpdate){
            if(resetConfiguration){
                /**
                 * If 'reset' property is set true or is truthy,
                 * any difference between placeholder and current value
                 * should trigger component re-render
                 */
                if(jsObject!==undefined) componentShouldUpdate = !identical(placeholder,jsObject);
            }
        }

        if(!componentShouldUpdate) return;

        const
            data    = this.tokenize(placeholder) as PlaceholderTokens,
            content = this.refContent,
            before  = this.caret !== null ? this.caret : content && content.ownerDocument.activeElement === content ? caretText(content) : null;
        this.updateTime = false;
        this.setState({
            prevPlaceholder : placeholder,
            plainText       : data.indentation,
            markupText      : data.markup,
            json            : '',
            jsObject        : undefined,
            lines           : data.lines,
            error           : data.error
        }, before === null ? undefined : () => moveCaret(this.refContent, before));

    }
    tokenize(something: unknown): Tokenization {
        if(typeof something !== 'object') return console.error('tokenize() expects object type properties only. Got \'' + typeof something + '\' type instead.');
        const locale = this.props.locale || defaultLocale;
        const newSpan = this.newSpan;

        /**
         *     DOM NODE || ONBLUR OR UPDATE
         */

        if('nodeType' in something!){
            const
                containerNode = (something as Node).cloneNode(true),
                hasChildren   = containerNode.hasChildNodes();
            if(!hasChildren) return {
                tokens   : [],
                noSpaces : '',
                indented : '',
                json     : '',
                jsObject : undefined,
                markup   : '',
                lines    : 1,
                error    : false
            };
            const children = containerNode.childNodes;

            let buffer: ContentBuffer = {
                tokens_unknown   : [],
                tokens_proto     : [],
                tokens_split     : [],
                tokens_fallback  : [],
                tokens_normalize : [],
                tokens_merge     : [],
                tokens_plainText : '',
                indented         : '',
                json             : '',
                jsObject         : undefined,
                markup           : ''
            }
            let pending = false;
            const add = (string: string, type: string) => {
                const tokens = buffer.tokens_unknown;
                if(pending && tokens.length > 0 && tokens[tokens.length - 1].string.slice(-1) !== '\n') tokens.push({ string : '\n', type : 'unknown' });
                pending = false;
                tokens.push({ string : string, type : type });
            };
            const read = (nodes: NodeListOf<ChildNode>) => {
                for(var i = 0; i < nodes.length; i++){
                    let child = nodes[i];
                    switch(child.nodeName){
                        case 'SPAN' :
                            if(!(child as Element).hasAttribute('type')){
                                read(child.childNodes);
                                break;
                            }
                            add(child.textContent!, (child as TokenSpan).attributes.type.textContent);
                        break;
                        case 'DIV' : case 'P' :
                            pending = true;
                            read(child.childNodes);
                            pending = true;
                        break;
                        case 'BR' :
                            if(child.textContent==='')
                            add('\n', 'unknown');
                        break;
                        case '#text' :
                            add((child as Text).data, 'unknown');
                        break;
                        case 'FONT' :
                            add(child.textContent!, 'unknown');
                        break;
                        default :
                            if(child.nodeType===1) read(child.childNodes);
                            else console.error('Unrecognized node:',{child})
                        break;
                    }
                }
            };
            read(children);
            function quarkize(text: string,prefix=''){
                let
                    buffer: QuarkBuffer = {
                        active    : false,
                        string    : '',
                        number    : '',
                        symbol    : '',
                        space     : '',
                        delimiter : '',
                        quarks    : []
                    };
                function pushAndStore(char: string,type: QuarkKind){
                    switch(type){
                        case 'symbol' : case 'delimiter' :
                            if(buffer.active) buffer.quarks.push({
                                string : buffer[buffer.active],
                                type   : prefix + '-' + buffer.active
                            });
                            buffer[buffer.active as QuarkKind] = '';
                            buffer.active  = type;
                            buffer[buffer.active] = char;
                        break;
                        default :
                            if(type!==buffer.active||([buffer.string,char].indexOf('\n')>-1)){
                                if(buffer.active) buffer.quarks.push({
                                    string : buffer[buffer.active],
                                    type   : prefix + '-' + buffer.active
                                });
                                buffer[buffer.active as QuarkKind] = '';
                                buffer.active  = type;
                                buffer[buffer.active] = char;
                            }
                            else buffer[type] += char;
                        break;
                    }
                }
                function finalPush(){
                    if(buffer.active){
                        buffer.quarks.push({
                            string : buffer[buffer.active],
                            type   : prefix + '-' + buffer.active
                        });
                        buffer[buffer.active] = '';
                        buffer.active = false;
                    }
                }
                for(var i = 0; i < text.length; i++){
                    const char = text.charAt(i);
                    switch(char){
                        case '"'      : case "'"      : pushAndStore(char,'delimiter'); break;
                        case ' '      : case '\u00A0' :
                        case '\t'     : pushAndStore(char,'space');     break;
                        case '{'      : case '}'      :
                        case '['      : case ']'      :
                        case ':'      : case ','      : pushAndStore(char,'symbol');    break;
                        case '0'      : case '1'      :
                        case '2'      : case '3'      :
                        case '4'      : case '5'      :
                        case '6'      : case '7'      :
                        case '8'      : case '9'      :
                            if(buffer.active==='string' && buffer.string!=='\n') pushAndStore(char,'string');
                            else pushAndStore(char,'number');
                        break;
                        case 'e'  : case 'E'  :
                            if(buffer.active==='number' && !/[eE]/.test(buffer.number) && /^[+-]?[0-9]/.test(text.slice(i + 1, i + 3))) pushAndStore(char,'number');
                            else pushAndStore(char,'string');
                        break;
                        case '+'  :
                            if(buffer.active==='number' && /[eE]$/.test(buffer.number) && /^[0-9]/.test(text.charAt(i + 1))) pushAndStore(char,'number');
                            else pushAndStore(char,'string');
                        break;
                        case '-'  :
                            if(i < text.length - 1)
                            if('0123456789'.indexOf(text.charAt(i + 1)) > -1){
                                pushAndStore(char,'number');
                                break;
                            }
                        case '.' :
                            if(i < text.length - 1 && i > 0)
                            if(
                                '0123456789'.indexOf(text.charAt(i + 1)) > -1 &&
                                '0123456789'.indexOf(text.charAt(i - 1)) > -1
                            ){
                                pushAndStore(char,'number');
                                break;
                            }
                        default : pushAndStore(char,'string'); break;
                    }
                }
                finalPush();
                return buffer.quarks;
            }
            for(var i = 0; i < buffer.tokens_unknown.length; i++){
                let token = buffer.tokens_unknown[i];
                const quarks = quarkize(token.string,'proto');
                for(let quark = 0; quark < quarks.length; quark++) buffer.tokens_proto.push(quarks[quark]);
            }
            function validToken(string: string,type: string){
                const quotes = '\'"';
                let
                    firstChar = '',
                    lastChar  = '',
                    quoteType: number | false = false;
                switch(type){
                    case 'primitive' : if(['true','false','null','undefined'].indexOf(string)===-1) return false; break;
                    case 'string' :
                        if(string.length < 2) return false;
                        firstChar = string.charAt(0),
                        lastChar  = string.charAt(string.length-1),
                        quoteType = quotes.indexOf(firstChar);
                        if(quoteType===-1)       return false;
                        if(firstChar!==lastChar) return false;
                        for(var i = 0; i < string.length; i++){
                            if(i > 0 && i < string.length - 1)
                            if(string.charAt(i)===quotes[quoteType])
                            if(string.charAt(i - 1)!=='\\')
                            return false;
                        }
                    break;
                    case 'key' :
                        if(string.length===0) return false;
                        firstChar = string.charAt(0),
                        lastChar  = string.charAt(string.length-1),
                        quoteType = quotes.indexOf(firstChar);
                        if(quoteType > -1){
                            if(string.length===1) return false;
                            if(firstChar!==lastChar) return false;
                            for(var i = 0; i < string.length; i++){
                                if(i > 0 && i < string.length - 1)
                                if(string.charAt(i)===quotes[quoteType])
                                if(string.charAt(i - 1)!=='\\')
                                return false;
                            }
                        } else {
                            const nonAlphanumeric = '\'"`.,:;{}[]&<>=~*%\\|/-+!?@^ \xa0';
                            for(var i = 0; i < nonAlphanumeric.length; i++){
                                const nonAlpha = nonAlphanumeric.charAt(i);
                                if(string.indexOf(nonAlpha) > -1) return false;
                            }
                        }
                    break;
                    case 'number' :
                        for(var i = 0; i < string.length ; i++){
                            if('0123456789'.indexOf(string.charAt(i))===-1)
                            if(i===0){
                                if('-'!==string.charAt(0)) return false;
                            }
                            else if('.'!==string.charAt(i)) return false;
                        }
                    break;
                    case 'symbol' :
                        if(string.length > 1) return false;
                        if('{[:]},'.indexOf(string)===-1) return false;
                    break;
                    case 'colon' :
                        if(string.length > 1) return false;
                        if(':'!==string) return false;
                    break;
                    default : return true; break;
                }
                return true;
            }
            for(var i = 0; i < buffer.tokens_proto.length; i++){
                let token = buffer.tokens_proto[i];
                if(token.type.indexOf('proto')===-1){
                    if(!validToken(token.string,token.type)){
                        const quarks = quarkize(token.string,'split');
                        for(let quark = 0; quark < quarks.length; quark++) buffer.tokens_split.push(quarks[quark]);
                    } else buffer.tokens_split.push(token);
                } else buffer.tokens_split.push(token);
            }
            for(var i = 0; i < buffer.tokens_split.length; i++){
                let token = buffer.tokens_split[i];
                let
                    type     = token.type,
                    string   = token.string,
                    length   = string.length,
                    fallback = [] as string[];
                if(type.indexOf('-') > -1){
                    type = type.slice(type.indexOf('-') + 1);
                    if(type!=='string') fallback.push('string');
                    fallback.push('key');
                    fallback.push('error');
                }
                let tokul: FallbackToken = {
                    string   : string,
                    length   : length,
                    type     : type,
                    fallback : fallback
                };
                buffer.tokens_fallback.push(tokul);
            }
            function tokenFollowed(){
                const last = buffer.tokens_normalize.length - 1;
                if(last<1) return false;
                for(var i = last; i >= 0; i--){
                    const previousToken = buffer.tokens_normalize[i];
                    switch(previousToken.type){
                        case 'space' : case 'linebreak' : break;
                        default : return previousToken; break;
                    }
                }
                return false;
            }
            let buffer2: BracketState = {
                brackets   : [],
                stringOpen : false,
                isValue    : false
            };
            for(var i = 0; i < buffer.tokens_fallback.length; i++){
                let token = buffer.tokens_fallback[i];
                const
                    type   = token.type,
                    string = token.string;
                let normalToken: NormalToken = {
                    type   : type as TokenType,
                    string : string
                };
                switch(type){
                    case 'symbol' : case 'colon' :
                        if(buffer2.stringOpen){
                            if(buffer2.isValue) normalToken.type = 'string';
                            else normalToken.type = 'key';
                            break;
                        }
                        switch(string){
                            case '[' : case '{' :
                                buffer2.brackets.push(string);
                                buffer2.isValue = buffer2.brackets[buffer2.brackets.length - 1]==='[';
                            break;
                            case ']' : case '}' :
                                buffer2.brackets.pop();
                                buffer2.isValue = buffer2.brackets[buffer2.brackets.length - 1]==='[';
                            break;
                            case ',' :
                                if((tokenFollowed() as NormalToken).type==='colon') break;
                                buffer2.isValue = buffer2.brackets[buffer2.brackets.length - 1]==='[';
                            break;
                            case ':' :
                                normalToken.type = 'colon';
                                buffer2.isValue = true;
                            break;
                        }
                    break;
                    case 'delimiter' :
                        if(buffer2.isValue) normalToken.type = 'string';
                        else normalToken.type = 'key';
                        if(!buffer2.stringOpen){ buffer2.stringOpen = string; break; }
                        if(i > 0){
                            const
                                previousToken = buffer.tokens_fallback[i - 1],
                                _string       = previousToken.string,
                                _type         = previousToken.type;
                            let backslashes = 0;
                            while(_string.charAt(_string.length - 1 - backslashes)==='\\') backslashes++;
                            if(_type==='string' && backslashes % 2 === 1) break;
                        }
                        if(buffer2.stringOpen===string){ buffer2.stringOpen = false; break; }
                    break;
                    case 'primitive' : case 'string' :
                        if(['false','true','null','undefined'].indexOf(string) > -1){
                            if(buffer2.stringOpen){
                                normalToken.type = buffer2.isValue ? 'string' : 'key';
                                break;
                            }
                            const lastIndex = buffer.tokens_normalize.length - 1;
                            if(lastIndex >= 0){
                                if(buffer.tokens_normalize[lastIndex].type !== 'string'){
                                    normalToken.type = 'primitive';
                                    break;
                                }
                                normalToken.type = 'string';
                                break;
                            }
                            normalToken.type = 'primitive';
                            break;
                        }
                        if(string==='\n') if(!buffer2.stringOpen){
                            normalToken.type = 'linebreak';
                            break;
                        }
                        if(buffer2.isValue) normalToken.type = 'string';
                        else normalToken.type = 'key';
                    break;
                    case 'space' :
                        if(buffer2.stringOpen)
                        if(buffer2.isValue) normalToken.type = 'string';
                        else normalToken.type = 'key';
                        break;
                    case 'number' :
                        if(buffer2.stringOpen)
                        if(buffer2.isValue) normalToken.type = 'string';
                        else normalToken.type = 'key';
                        break;
                    default :

                    break;
                }
                buffer.tokens_normalize.push(normalToken);
            }
            for(var i = 0; i < buffer.tokens_normalize.length; i++){
                const token = buffer.tokens_normalize[i];
                let mergedToken: MergedToken = {
                    string  : token.string,
                    type    : token.type,
                    tokens  : [i]
                };
                if(['symbol','colon'].indexOf(token.type)===-1)
                if(i + 1 < buffer.tokens_normalize.length){
                    let count = 0;
                    for(var u = i + 1; u < buffer.tokens_normalize.length; u++){
                        const nextToken = buffer.tokens_normalize[u];
                        if(token.type!==nextToken.type) break;
                        mergedToken.string += nextToken.string;
                        mergedToken.tokens.push(u);
                        count++;
                    }
                    i += count;
                }
                buffer.tokens_merge.push(mergedToken);
            }
            const
                quotes = '\'"',
                alphanumeric = (
                    'abcdefghijklmnopqrstuvwxyz' +
                    'ABCDEFGHIJKLMNOPQRSTUVWXYZ' +
                    '0123456789' +
                    '_$'
                );
            var
                error = false as TokenError | false,
                line  = buffer.tokens_merge.length > 0 ? 1 : 0;
            buffer2 = {
                brackets   : [],
                stringOpen : false,
                isValue    : false
            };
            function setError(tokenID: number,reason: string,offset=0){
                error = {
                    token  : tokenID,
                    line   : line,
                    reason : reason
                };
                buffer.tokens_merge[tokenID+offset].type = 'error';
            }
            function followedBySymbol(tokenID: number,options: string[]){
                if(tokenID===undefined) console.error('tokenID argument must be an integer.');
                if(options===undefined) console.error('options argument must be an array.');
                if(tokenID===buffer.tokens_merge.length-1) return false;
                for(var i = tokenID + 1; i < buffer.tokens_merge.length; i++){
                    const nextToken = buffer.tokens_merge[i];
                    switch(nextToken.type){
                        case 'space' : case 'linebreak' : break;
                        case 'symbol' : case 'colon' :
                            if(options.indexOf(nextToken.string)>-1) return i;
                            else return false;
                        break;
                        default : return false; break;
                    }
                }
                return false;
            }
            function followsSymbol(tokenID: number,options: string[]){
                if(tokenID===undefined) console.error('tokenID argument must be an integer.');
                if(options===undefined) console.error('options argument must be an array.');
                if(tokenID===0) return false;
                for(var i = tokenID - 1; i >= 0; i--){
                    const previousToken = buffer.tokens_merge[i];
                    switch(previousToken.type){
                        case 'space' : case 'linebreak' : break;
                        case 'symbol' : case 'colon' :
                            if(options.indexOf(previousToken.string)>-1) return true;
                            return false;
                        break;
                        default : return false; break;
                    }
                }
                return false;
            }
            function symbolBefore(tokenID: number){
                for(var i = tokenID - 1; i >= 0; i--){
                    const previousToken = buffer.tokens_merge[i];
                    if(previousToken.type!=='space'&&previousToken.type!=='linebreak') return previousToken.string;
                }
                return '';
            }
            function typeFollowed(tokenID: number){
                if(tokenID===undefined) console.error('tokenID argument must be an integer.');
                if(tokenID===0) return false;
                for(var i = tokenID - 1; i >= 0; i--){
                    const previousToken = buffer.tokens_merge[i];
                    switch(previousToken.type){
                        case 'space' : case 'linebreak' : break;
                        default : return previousToken.type; break;
                    }
                }
                return false;
            }
            let bracketList: BracketPosition[] = [];
            const jsonStarts: number[] = [];
            for(var i = 0; i < buffer.tokens_merge.length; i++){
                if(error) break;
                jsonStarts[i] = buffer.json.length;
                let
                    token  = buffer.tokens_merge[i],
                    string = token.string,
                    type   = token.type,
                    found: string | boolean = false;

                switch(type){
                    case 'space' : break;
                    case 'linebreak' : line++; break;
                    case 'symbol' :
                        switch(string){
                            case '{' :
                            case '[' :
                                found = followsSymbol(i,['}',']']);
                                if(found){
                                    setError(i,format(locale.invalidToken.tokenSequence.prohibited, {
                                        firstToken: symbolBefore(i),
                                        secondToken: string
                                    }));
                                    break;
                                }
                                if(string==='['&&symbolBefore(i)!=='')
                                if(!followsSymbol(i,[':','[',','])){
                                    setError(i,format(locale.invalidToken.tokenSequence.permitted, {
                                        firstToken: "[",
                                        secondToken: [":", "[", ","]
                                    }));
                                    break;
                                }
                                if(string==='{')
                                if(followsSymbol(i,['{'])){
                                    setError(i,format(locale.invalidToken.double, {
                                        token: "{"
                                    }));
                                    break;
                                }
                                buffer2.brackets.push(string);
                                buffer2.isValue = buffer2.brackets[buffer2.brackets.length - 1]==='[';
                                bracketList.push({ i : i, line : line, string : string });
                                break;
                            case '}' :
                            case ']' :
                                if(string==='}')
                                if(buffer2.brackets[buffer2.brackets.length-1]!=='{'){
                                    setError(i,format(locale.brace.curly.missingOpen));
                                    break;
                                }
                                if(string==='}')
                                if(followsSymbol(i,[','])){
                                    setError(i,format(locale.invalidToken.tokenSequence.prohibited, {
                                        firstToken: ",",
                                        secondToken: "}"
                                    }));
                                    break;
                                }
                                if(string===']')
                                if(buffer2.brackets[buffer2.brackets.length-1]!=='['){
                                    setError(i,format(locale.brace.square.missingOpen));
                                    break;
                                }
                                if(string===']')
                                if(followsSymbol(i,[':'])){
                                    setError(i,format(locale.invalidToken.tokenSequence.prohibited, {
                                        firstToken: ":",
                                        secondToken: "]"
                                    }));
                                    break;
                                }
                                buffer2.brackets.pop();
                                buffer2.isValue = buffer2.brackets[buffer2.brackets.length - 1]==='[';
                                bracketList.push({ i : i, line : line, string : string });
                                break;
                            case ',' :
                                found = followsSymbol(i,['{']);
                                if(found){
                                    if(followedBySymbol(i,['}'])){
                                        setError(i,format(locale.brace.curly.cannotWrap, {
                                            token: ","
                                        }));
                                        break;
                                    }
                                    setError(i,format(locale.invalidToken.tokenSequence.prohibited, {
                                        firstToken: "{",
                                        secondToken: ","
                                    }));
                                    break;
                                }
                                if(followedBySymbol(i,['}',',',']'])){
                                    setError(i,format(locale.noTrailingOrLeadingComma));
                                    break;
                                }
                                found = typeFollowed(i);
                                switch(found){
                                    case 'key' :
                                    case 'colon' :
                                        setError(i,format(locale.invalidToken.termSequence.prohibited, {
                                            firstTerm: found==='key' ? locale.types.key : locale.symbols.colon,
                                            secondTerm: locale.symbols.comma
                                        }));
                                        break;
                                    case 'symbol' :
                                        if(followsSymbol(i,['{'])){
                                            setError(i,format(locale.invalidToken.tokenSequence.prohibited, {
                                                firstToken: "{",
                                                secondToken: ","
                                            }));
                                            break;
                                        }
                                        break;
                                    default : break;
                                }
                                buffer2.isValue = buffer2.brackets[buffer2.brackets.length - 1]==='[';
                                break;
                            default : break;
                        }
                        buffer.json += string;
                    break;
                    case 'colon' :
                        found = followsSymbol(i,['[']);
                        if(found&&followedBySymbol(i,[']'])){
                            setError(i,format(locale.brace.square.cannotWrap, {
                                token: ":"
                            }));
                            break;
                        }
                        if(found){
                            setError(i,format(locale.invalidToken.tokenSequence.prohibited, {
                                firstToken: "[",
                                secondToken: ":"
                            }));
                            break;
                        }
                        if(typeFollowed(i)!=='key'){
                            setError(i,format(locale.invalidToken.termSequence.permitted, {
                                firstTerm: locale.symbols.colon,
                                secondTerm: locale.types.key
                            }));
                            break;
                        }
                        if(followedBySymbol(i,['}',']'])){
                            setError(i,format(locale.invalidToken.termSequence.permitted, {
                                firstTerm: locale.symbols.colon,
                                secondTerm: locale.types.value
                            }));
                            break;
                        }
                        buffer2.isValue = true;
                        buffer.json += string;
                        break;
                    case 'key' :
                    case 'string' :
                        let
                            firstChar     = string.charAt(0),
                            lastChar      = string.charAt(string.length - 1),
                            quote_primary = quotes.indexOf(firstChar);
                        if(quotes.indexOf(firstChar)===-1)
                        if(quotes.indexOf(lastChar)!==-1){
                            setError(i,format(locale.string.missingOpen, {
                                quote: firstChar
                            }));
                            break;
                        }
                        if(quotes.indexOf(lastChar)===-1)
                        if(quotes.indexOf(firstChar)!==-1){
                            setError(i,format(locale.string.missingClose, {
                                quote: firstChar,
                            }));
                            break;
                        }
                        if(quotes.indexOf(firstChar)>-1)
                        if(firstChar!==lastChar){
                            setError(i,format(locale.string.missingClose, {
                                quote: firstChar,
                            }));
                            break;
                        }
                        if('string'===type)
                        if(quotes.indexOf(firstChar)===-1 && quotes.indexOf(lastChar)===-1){
                            setError(i,format(locale.string.mustBeWrappedByQuotes));
                            break;
                        }
                        if('key'===type)
                        if(followedBySymbol(i,['}',']'])){
                            setError(i,format(locale.invalidToken.termSequence.permitted, {
                                firstTerm: locale.types.key,
                                secondTerm: locale.symbols.colon
                            }));
                        }
                        if(quotes.indexOf(firstChar)===-1 && quotes.indexOf(lastChar)===-1)
                        for(var h: Unread<number, typeof quote_primary> = 0; h < string.length; h++){
                            if(error) break;
                            const c = string.charAt(h);
                            if(alphanumeric.indexOf(c)===-1){
                                setError(i,format(locale.string.nonAlphanumeric, {
                                    token: c,
                                }));
                                break;
                            }
                        }
                        if(firstChar==="'") string = '"' + escapeDoubleQuotes(string.slice(1,-1)) + '"';
                        else if (firstChar!=='"') string = '"' + string + '"';
                        if('key'===type)
                        if('key'===typeFollowed(i)){
                            if(i>0)
                            if(!isNaN(buffer.tokens_merge[i-1] as unknown as number)){
                                (buffer.tokens_merge[i-1] as MergedToken | string) += buffer.tokens_merge[i] as MergedToken & string;
                                setError(i,format(locale.key.numberAndLetterMissingQuotes));
                                break;
                            }
                            setError(i,format(locale.key.spaceMissingQuotes));
                            break;
                        }
                        if('key'===type)
                        if(!followsSymbol(i,['{',','])){
                            setError(i,format(locale.invalidToken.tokenSequence.permitted, {
                                firstToken: type,
                                secondToken: ["{", ","]
                            }));
                            break;
                        }
                        if('string'===type)
                        if(!followsSymbol(i,['[',':',','])){
                            setError(i,format(locale.invalidToken.tokenSequence.permitted, {
                                firstToken: type,
                                secondToken: ["[", ":", ","]
                            }));
                            break;
                        }
                        if('key'===type)
                        if(buffer2.isValue){
                            setError(i,format(locale.string.unexpectedKey));
                            break;
                        }
                        if('string'===type)
                        if(!buffer2.isValue){
                            setError(i,format(locale.key.unexpectedString));
                            break;
                        }
                        buffer.json += string;
                    break;
                    case 'number' : case 'primitive' :
                        if(followsSymbol(i,['{'])){
                            buffer.tokens_merge[i].type = 'key';
                            type = buffer.tokens_merge[i].type;
                            string = '"' + string + '"';
                        }
                        else
                            if(typeFollowed(i)==='key'){
                                buffer.tokens_merge[i].type = 'key';
                                type = buffer.tokens_merge[i].type;
                            }
                            else
                                if(!followsSymbol(i,['[',':',','])){
                                    setError(i,format(locale.invalidToken.tokenSequence.permitted, {
                                        firstToken: type,
                                        secondToken: ["[", ":", ","]
                                    }));
                                    break;
                                }
                        if(type!=='key')
                        if(!buffer2.isValue){
                            buffer.tokens_merge[i].type = 'key';
                            type = buffer.tokens_merge[i].type;
                            string = '"' + string + '"';
                        }
                        if(type==='primitive')
                        if(string==='undefined')
                            setError(i,format(locale.invalidToken.useInstead, {
                                badToken: "undefined",
                                goodToken: "null"
                            }));
                        buffer.json += string;
                    break;
                }
            }
            const escapedJson = buffer.json;
            let noEscapedSingleQuote = '';
            for(var i = 0; i < buffer.json.length; i++){
                let
                    current = buffer.json.charAt(i),
                    next    = '';
                if(i + 1 < buffer.json.length){
                    next = buffer.json.charAt(i+1);
                    if(current==='\\' && next==="'"){
                        noEscapedSingleQuote += next;
                        i++;
                        continue;
                    }
                    if(current==='\\' && next==='\\'){
                        noEscapedSingleQuote += current + next;
                        i++;
                        continue;
                    }
                }
                noEscapedSingleQuote += current;
            }
            buffer.json = noEscapedSingleQuote;
            if(!error){
                const maxIterations = Math.ceil(bracketList.length / 2);
                let
                    round = 0,
                    delta = false;
                function removePair(index: number){
                    bracketList.splice(index + 1,1);
                    bracketList.splice(index,1);
                    if(!delta) delta = true;
                }
                while(bracketList.length>0){
                    delta = false;
                    for(var tokenCount = 0; tokenCount < bracketList.length - 1; tokenCount++){
                        const pair = bracketList[tokenCount].string + bracketList[tokenCount+1].string;
                        if(['[]','{}'].indexOf(pair)>-1) removePair(tokenCount);
                    }
                    round++;
                    if(!delta) break;
                    if(round>=maxIterations) break;
                }
                if(bracketList.length>0){
                    const
                        _tokenString        = bracketList[0].string,
                        _tokenPosition      = bracketList[0].i,
                        _closingBracketType = _tokenString==='['?']':'}';
                    line = bracketList[0].line;
                    setError(_tokenPosition,format(locale.brace[_closingBracketType === ']' ? 'square' : 'curly'].missingClose));
                }
            }
            if(!error)
            if([undefined,''].indexOf(buffer.json)===-1)
            try{
                buffer.jsObject = JSON.parse(buffer.json);
            }
            catch(err){
                void err;
                let
                    tokenIndex = 0,
                    _line      = 1,
                    from       = 0;
                for(let kept = locateJsonError(buffer.json); kept > 0; kept--){
                    if(escapedJson.charAt(from)==='\\' && escapedJson.charAt(from+1)==='\\' && kept > 1){
                        from++;
                        kept--;
                    }
                    else if(escapedJson.charAt(from)==='\\' && escapedJson.charAt(from+1)==="'") from++;
                    from++;
                }
                for(let i = 0; i < buffer.tokens_merge.length; i++)
                    if(jsonStarts[i] <= from && ['space','linebreak'].indexOf(buffer.tokens_merge[i].type)===-1) tokenIndex = i;
                for(let i = 0; i < tokenIndex; i++)
                    if(buffer.tokens_merge[i].type==='linebreak') _line++;
                const token = buffer.tokens_merge[tokenIndex];
                line = _line;
                let backslashCount = 0;
                for(let i = 0; i < (token as MergedToken).string.length; i++){
                    const char = (token as MergedToken).string.charAt(i);
                    if(char==='\\')
                        backslashCount = backslashCount > 0 ? backslashCount + 1 : 1;
                    else{
                        if(backslashCount % 2 !== 0)
                            if('\'"/bfnrtu'.indexOf(char)===-1){
                                setError(tokenIndex,format(locale.invalidToken.unexpected, {
                                    token: '\\'
                                }));
                            }
                        backslashCount = 0;
                    }
                }
                if(!error)
                setError(tokenIndex,format(locale.invalidToken.unexpected, {
                    token: (token as MergedToken).string
                }));
            }
            let
                _line   = 1,
                _depth  = 0;
            function newIndent(){
                var space = [];
                for (var i = 0; i < _depth * 2; i++) space.push('&nbsp;');
                return space.join('');
            }
            function newLineBreak(byPass=false){
                _line++;
                if(_depth > 0 || byPass){ return '<br>'; }
                return '';
            }
            function newLineBreakAndIndent(byPass=false){
                return newLineBreak(byPass) + newIndent();
            };
            if(!error)
            for(var i = 0; i < buffer.tokens_merge.length; i++){
                const
                    token  = buffer.tokens_merge[i],
                    string = token.string,
                    type   = token.type;
                switch(type){
                    case 'space' : case 'linebreak' : break;
                    case 'string' : case 'number'    : case 'primitive' : case 'error' :
                        buffer.markup += ((followsSymbol(i,[',','[']) ? newLineBreakAndIndent() : '') + newSpan(i,token,_depth));
                    break;
                    case 'key' :
                        buffer.markup += (newLineBreakAndIndent() + newSpan(i,token,_depth));
                    break;
                    case 'colon' :
                        buffer.markup += (newSpan(i,token,_depth) + '&nbsp;');
                    break;
                    case 'symbol' :
                        switch(string){
                            case '[' : case '{' :
                                buffer.markup += ((!followsSymbol(i,[':']) ? newLineBreakAndIndent() : '') + newSpan(i,token,_depth)); _depth++;
                            break;
                            case ']' : case '}' :
                                _depth--;
                                const
                                    islastToken  = i === buffer.tokens_merge.length - 1,
                                    _adjustment = i > 0 ? ['[','{'].indexOf(buffer.tokens_merge[i-1].string)>-1  ? '' : newLineBreakAndIndent(islastToken) : '';
                                buffer.markup += (_adjustment + newSpan(i,token,_depth));
                            break;
                            case ',' :
                                buffer.markup += newSpan(i,token,_depth);
                            break;
                        }
                    break;
                }
            }
            if(error){
                let _line_fallback = 1;
                function countCarrigeReturn(string: string){
                    let count = 0;
                    for(var i = 0; i < string.length; i++){
                        if(['\n','\r'].indexOf(string[i])>-1) count++;
                    }
                    return count;
                }
                _line = 1;
                for(var i = 0; i < buffer.tokens_merge.length; i++){
                    const
                        token  = buffer.tokens_merge[i],
                        type   = token.type,
                        string = token.string;
                    if(type==='linebreak') _line++;
                    buffer.markup += newSpan(i,token,_depth);
                    _line_fallback += countCarrigeReturn(string);
                }
                _line++;
                _line_fallback++;
                if(_line < _line_fallback) _line = _line_fallback;
            }
            for(var i = 0; i < buffer.tokens_merge.length; i++){
                let token = buffer.tokens_merge[i];
                buffer.indented += token.string;
                if(['space','linebreak'].indexOf(token.type)===-1) buffer.tokens_plainText += token.string;
            }
            if(buffer.tokens_plainText==='') buffer.indented = '';
            if(error){
                function isFunction(functionToCheck: unknown) {
                    return functionToCheck && {}.toString.call(functionToCheck) === '[object Function]';
                }
                if('modifyErrorText' in this.props)
                if(isFunction(this.props.modifyErrorText))
                error.reason = this.props.modifyErrorText!(error.reason);
            }
            return {
                tokens   : buffer.tokens_merge,
                noSpaces : buffer.tokens_plainText,
                indented : buffer.indented,
                json     : buffer.json,
                jsObject : buffer.jsObject,
                markup   : buffer.markup,
                lines    : _line,
                error    : error
            };
        };

        /**
         *     JS OBJECTS || PLACEHOLDER
         */

        if(!('nodeType' in something!)){
            let buffer: PlaceholderBuffer = {
                inputText       : JSON.stringify(something),
                position        : 0,
                currentChar     : '',
                tokenPrimary    : '',
                tokenSecondary  : '',
                brackets        : [],
                isValue         : false,
                stringOpen      : false,
                stringStart     : 0,
                tokens          : []
            };

            function escape_character(): Unread<boolean, typeof extract> {
                if(buffer.currentChar!=='\\') return false;
                return true;
            }
            function extract(string: string,position: number){
                return string.slice(0, position) + string.slice(position + 1);
            }
            function determine_string(){
                if('\'"'.indexOf(buffer.currentChar)===-1) return false;
                if(!buffer.stringOpen){
                    add_tokenSecondary();
                    buffer.stringStart = buffer.position;
                    buffer.stringOpen = buffer.currentChar;
                    return true;
                }
                if(buffer.stringOpen===buffer.currentChar){
                    add_tokenSecondary();
                    const stringToken = buffer.inputText.substring(buffer.stringStart,buffer.position + 1);
                    add_tokenPrimary(stringToken);
                    buffer.stringOpen = false;
                    return true;
                }
                return false;
            }
            function determine_value(){
                if(':,{}[]'.indexOf(buffer.currentChar)===-1) return false;
                if(buffer.stringOpen) return false;
                add_tokenSecondary();
                add_tokenPrimary(buffer.currentChar);
                switch(buffer.currentChar){
                    case ':' : buffer.isValue = true; return true; break;
                    case '{' : case '[' : buffer.brackets.push(buffer.currentChar); break;
                    case '}' : case ']' : buffer.brackets.pop(); break;
                }
                if(buffer.currentChar!==':') buffer.isValue = (buffer.brackets[buffer.brackets.length-1]==='[');
                return true;
            }
            function add_tokenSecondary(){
                if(buffer.tokenSecondary.length===0) return false;
                buffer.tokens.push(buffer.tokenSecondary);
                buffer.tokenSecondary = '';
                return true;
            }
            function add_tokenPrimary(value: string){
                if(value.length===0) return false;
                buffer.tokens.push(value);
                return true;
            }
            for(var i = 0; i < buffer.inputText.length; i++){
                buffer.position = i;
                buffer.currentChar = buffer.inputText.charAt(buffer.position);
                const
                    a = determine_value(),
                    b = determine_string(),
                    c = escape_character();
                if(!a&&!b&&!c) if(!buffer.stringOpen) buffer.tokenSecondary += buffer.currentChar;
                if(c && buffer.stringOpen) i++;
            }
            let buffer2: PlaceholderState = { brackets : [], isValue : false, tokens: [] };
            buffer2.tokens = buffer.tokens.map( token => {
                let
                    type: PlaceholderTokenType = '',
                    string = '',
                    value: PlaceholderValue = '';
                switch(token){
                    case ',' :
                        type   = 'symbol';
                        string = token;
                        value  = token;
                        buffer2.isValue = (buffer2.brackets[buffer2.brackets.length-1]==='[');
                        break;
                    case ':' :
                        type   = 'symbol';
                        string = token;
                        value  = token;
                        buffer2.isValue = true;
                        break;
                    case '{' : case '[' :
                        type   = 'symbol';
                        string = token;
                        value  = token;
                        buffer2.brackets.push(token);
                        buffer2.isValue = (buffer2.brackets[buffer2.brackets.length-1]==='[');
                        break;
                    case '}' : case ']' :
                        type   = 'symbol';
                        string = token;
                        value  = token;
                        buffer2.brackets.pop();
                        buffer2.isValue = (buffer2.brackets[buffer2.brackets.length-1]==='[');
                        break;
                    case 'undefined' :
                        type   = 'primitive';
                        string = token;
                        value  = undefined;
                        break;
                    case 'null' :
                        type   = 'primitive';
                        string = token;
                        value  = null;
                        break;
                    case 'false' :
                        type   = 'primitive';
                        string = token;
                        value  = false;
                        break;
                    case 'true' :
                        type   = 'primitive';
                        string = token;
                        value  = true;
                        break;
                    default :
                        const C = token.charAt(0);
                        function stripQuotesFromKey(text: string){
                            if(text.length===0) return text;
                            if(['""',"''"].indexOf(text)>-1) return "''";
                            let wrappedInQuotes = false;
                            for(var i = 0; i < 2; i++){
                                if([text.charAt(0),text.charAt(text.length-1)].indexOf(['"',"'"][i])>-1){
                                    wrappedInQuotes = true;
                                    break;
                                }
                            }
                            if(wrappedInQuotes && text.length >= 2) text = text.slice(1, -1);
                            const
                                nonAlphaNumeric = text.replace(/\w/g,''),
                                alphaNumeric    = text.replace(/\W+/g,''),
                                mayRemoveQuotes = ((nonAlphaNumeric: string,text: Unread<string, typeof alphaNumeric>) => {
                                    let numberAndLetter = false;
                                    for(var i = 0; i < text.length; i++){
                                        if(i===0) if(isNaN(text.charAt(i) as unknown as number)) break;
                                        if(isNaN(text.charAt(i) as unknown as number)){
                                            numberAndLetter = true;
                                            break;
                                        }
                                    }
                                    return !(nonAlphaNumeric.length > 0 || numberAndLetter);
                                })(nonAlphaNumeric,text),
                                hasQuotes = ((string: string) => {
                                    for(var i = 0; i < string.length; i++){
                                        if(["'",'"'].indexOf(string.charAt(i))>-1) return true;
                                    }
                                    return false;
                                })(nonAlphaNumeric);
                            if(hasQuotes){
                                let newText = '';
                                const charList = text.split('');
                                for(var ii = 0; ii < charList.length; ii++){
                                    let char = charList[ii];
                                    if(char==='\\' && ii + 1 < charList.length) char += charList[++ii];
                                    else if(["'",'"'].indexOf(char)>-1) char = '\\' + char;
                                    newText += char;
                                }
                                text = newText;
                            }
                            if(!mayRemoveQuotes)
                                return "'" + text + "'";
                            else
                                return text;
                        }
                        if('\'"'.indexOf(C) > -1){
                            if(buffer2.isValue) type = 'string'; else type = 'key';
                            if(type==='key') string = stripQuotesFromKey(token);
                            if(type==='string'){
                                string = '';
                                const charList2 = token.slice(1, -1).split('');
                                for(var ii = 0; ii < charList2.length; ii++){
                                    let char = charList2[ii];
                                    if(char==='\\' && ii + 1 < charList2.length) char += charList2[++ii];
                                    else if('\'\"'.indexOf(char)>-1) char = '\\' + char;
                                    string += char;
                                }
                                string = "'" + string + "'";
                            }
                            value = string;
                            break;
                        }
                        if(!isNaN(token as unknown as number)){
                            type   = 'number';
                            string = token;
                            value  = Number(token);
                            break;
                        }
                        if(token.length > 0)
                        if(!buffer2.isValue){
                            type = 'key';
                            string = token;
                            if(string.indexOf(' ') > -1) string = "'" + string + "'";
                            value = string;
                            break;
                        }
                }
                return {
                    type   : type,
                    string : string,
                    value  : value,
                    depth  : buffer2.brackets.length
                }
            });
            let clean = '';
            for(var i = 0; i < buffer2.tokens.length; i++){
                let token = buffer2.tokens[i];
                clean += token.string;
            }
            function indent(number: number) {
                var space = [];
                for (var i = 0; i < number * 2; i++) space.push(' ');
                return (number > 0 ? '\n' : '') + space.join('');
            };
            let indentation = '';
            for(var i = 0; i < buffer2.tokens.length; i++){
                let token = buffer2.tokens[i];
                switch(token.string){
                    case '[' : case '{' :
                        const nextToken = i < (buffer2.tokens.length - 1) - 1 ? buffer2.tokens[i+1] : '';
                        if('}]'.indexOf((nextToken as PlaceholderToken).string)===-1)
                            indentation += token.string + indent(token.depth);
                        else
                            indentation += token.string;
                        break;
                    case ']' : case '}' :
                        const prevToken = i > 0 ? buffer2.tokens[i-1] : '';
                        if('[{'.indexOf((prevToken as PlaceholderToken).string)===-1)
                            indentation += indent(token.depth) + token.string;
                        else
                            indentation += token.string;
                        break;
                    case ':' : indentation += token.string + ' '; break;
                    case ',' : indentation += token.string + indent(token.depth); break;
                    default : indentation += token.string; break;
                }
            }
            let lines = 1;
            function indentII(number: number){
                var space = [];
                if(number > 0 ) lines++;
                for (var i = 0; i < number * 2; i++) space.push('&nbsp;');
                return (number > 0 ? '<br>' : '') + space.join('');
            };
            let markup = '';
            const lastIndex = buffer2.tokens.length - 1;
            for(var i = 0; i < buffer2.tokens.length; i++){
                let token =  buffer2.tokens[i];
                let span = newSpan(i,token,token.depth);
                switch(token.string){
                    case '{' : case '[' :
                        const nextToken = i < (buffer2.tokens.length - 1) - 1 ? buffer2.tokens[i+1] : '';
                        if('}]'.indexOf((nextToken as PlaceholderToken).string)===-1)
                            markup += span + indentII(token.depth);
                        else
                            markup += span;
                        break;
                    case '}' : case ']' :
                        const prevToken = i > 0 ? buffer2.tokens[i-1] : '';
                        if('[{'.indexOf((prevToken as PlaceholderToken).string)===-1)
                            markup += indentII(token.depth) + ( lastIndex === i ? '<br>' : '' ) + span;
                        else
                            markup += span;
                        break;
                    case ':' : markup += span + ' '; break;
                    case ',' : markup += span + indentII(token.depth); break;
                    default  : markup += span; break;
                }
            }
            lines += 2;
            return {
                tokens   : buffer2.tokens,
                noSpaces : clean,
                indented : indentation,
                json     : JSON.stringify(something),
                jsObject : something!,
                markup   : markup,
                lines    : lines
            };
        }
    }
}

export default JSONInput;
