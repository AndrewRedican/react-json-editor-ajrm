/*
 * Checked by `npm run typecheck`, never run: every locale has every text the Locale type
 * names, each as a string. The locale files themselves carry no annotation, so that what is
 * built from them stays what it was.
 */
import { Locale } from '../../src/types';
import de from '../../src/locale/de';
import en from '../../src/locale/en';
import es from '../../src/locale/es';
import fr from '../../src/locale/fr';
import hin from '../../src/locale/hin';
import id from '../../src/locale/id';
import jpn from '../../src/locale/jpn';
import pt from '../../src/locale/pt';
import ru from '../../src/locale/ru';
import ta from '../../src/locale/ta';
import zhCn from '../../src/locale/zh-cn';

export const locales: { [language: string]: Locale } = { de, en, es, fr, hin, id, jpn, pt, ru, ta, 'zh-cn': zhCn };
