import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { act, create, ReactTestInstance, ReactTestRenderer } from 'react-test-renderer';
import { makeStyles } from '../../design/styles';
import { Lang, ThemeProvider, themeFor } from '../../design/theme';
import { translate, StringKey } from '../../lib/strings';
import { AppBar } from '../chrome';

jest.mock('lucide-react-native', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  return new Proxy({}, { get: () => (props: object) => createElement('Icon', props) });
});
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => false }) }));
jest.mock('../../lib/sync', () => ({ runSync: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 24, bottom: 0, left: 0, right: 0 }),
}));

let mockLang: Lang = 'en';
jest.mock('../../state/app', () => {
  const { translate: realTranslate } = jest.requireActual<typeof import('../../lib/strings')>('../../lib/strings');
  return {
    directionStyle: (rtl: boolean) => ({ direction: rtl ? 'rtl' : 'ltr' }),
    useApp: () => ({
      lang: mockLang,
      setLang: jest.fn(),
      setSosOpen: jest.fn(),
      rtl: mockLang === 'ur',
      tr: (key: StringKey, vars?: Record<string, string | number>) => realTranslate(mockLang, key, vars),
    }),
  };
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Flat = Record<string, number | string | undefined>;
const flat = (style: unknown): Flat => (typeof style === 'function' ? {} : (StyleSheet.flatten(style as never) as Flat) ?? {});

const LONG_SUB =
  'Pediatric severe pneumonia and very severe febrile disease: assess, classify, treat and refer at once, then review in two days';

// The strings each chromed screen passes to AppBar today (home.tsx, alerts.tsx, health.tsx,
// case.tsx, guidance.tsx, settings.tsx). Health, Case and Guidance stay hard-coded English.
const screens = (lang: Lang): { name: string; title: string; sub?: string }[] => {
  const tr = (key: StringKey) => translate(lang, key);
  return [
    { name: 'Home', title: 'CryoHealth', sub: tr('place.gb') },
    { name: 'Alerts', title: tr('alerts.title'), sub: tr('alerts.sub') },
    { name: 'Health', title: 'Health assistant', sub: 'Works offline' },
    { name: 'New case', title: 'New case', sub: 'Saved on this phone. Syncs later.' },
    { name: 'Guidance', title: 'Guidance', sub: LONG_SUB },
    { name: 'Settings', title: tr('settings.title'), sub: tr('settings.noAccount') },
    { name: 'Guidance, 250-character subtitle', title: 'Guidance', sub: LONG_SUB.repeat(2) },
  ];
};

function render(lang: Lang, back: boolean, title: string, sub?: string): ReactTestRenderer {
  mockLang = lang;
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(
      <ThemeProvider name="light" lang={lang}>
        <AppBar title={title} sub={sub} back={back} />
      </ThemeProvider>,
    );
  });
  return tree;
}

// Pressable is a memo component, so a test instance's type is its inner function, not the export.
const isPressable = (n: ReactTestInstance) =>
  typeof n.type === 'function' && ((n.type as { displayName?: string }).displayName ?? n.type.name) === 'Pressable';

const pressable = (tree: ReactTestRenderer, label: string): ReactTestInstance[] =>
  tree.root.findAll((n) => isPressable(n) && n.props.accessibilityLabel === label);

const titleOf = (tree: ReactTestRenderer): ReactTestInstance =>
  tree.root.findAll((n) => n.type === Text && n.props.accessibilityRole === 'header')[0];

const ancestors = (node: ReactTestInstance): ReactTestInstance[] => {
  const out: ReactTestInstance[] = [];
  for (let p = node.parent; p; p = p.parent) out.push(p);
  return out;
};

const isHost = (n: ReactTestInstance, name: string) => (n.type as unknown) === name;
const hostView = (node: ReactTestInstance) => ancestors(node).find((n) => isHost(n, 'View'))!;
const actionRowOf = (tree: ReactTestRenderer, lang: Lang) => {
  const settings = pressable(tree, translate(lang, 'a11y.settings'))[0];
  return ancestors(settings).find((n) => flat(n.props.style).flexDirection === 'row')!;
};

describe.each([
  ['en', true],
  ['en', false],
  ['ur', true],
  ['ur', false],
] as [Lang, boolean][])('AppBar in %s, back=%s', (lang, back) => {
  const each = (check: (tree: ReactTestRenderer, name: string) => boolean): string[] =>
    screens(lang)
      .filter(({ name, title, sub }) => !check(render(lang, back, title, sub), name))
      .map(({ name }) => name);

  test('never truncates a title or subtitle', () => {
    expect(
      each((tree) => tree.root.findAll((n) => n.type === Text).every((n) => n.props.numberOfLines === undefined && n.props.ellipsizeMode === undefined)),
    ).toEqual([]);
  });

  test('has no fixed height above the title', () => {
    expect(
      each((tree) => ancestors(titleOf(tree)).every((n) => {
        const s = flat(n.props.style);
        return s.height === undefined && s.maxHeight === undefined;
      })),
    ).toEqual([]);
  });

  test('keeps the title off the row that holds the buttons', () => {
    expect(
      each((tree) => ancestors(titleOf(tree)).every((n) => flat(n.props.style).flexDirection !== 'row')),
    ).toEqual([]);
  });

  test('keeps the buttons out of the title band', () => {
    expect(
      each((tree) => {
        const band = hostView(titleOf(tree));
        return band.findAll(isPressable).length === 0 && !actionRowOf(tree, lang).findAll((n) => n === titleOf(tree)).length;
      }),
    ).toEqual([]);
  });

  test('puts the back or logo, settings, language and SOS in the action row', () => {
    expect(
      each((tree) => {
        const row = actionRowOf(tree, lang);
        const inRow = (label: string) => row.findAll((n) => isPressable(n) && n.props.accessibilityLabel === label).length === 1;
        const start = back
          ? inRow(translate(lang, 'a11y.back'))
          : pressable(tree, translate(lang, 'a11y.back')).length === 0 && row.findAll((n) => n.props.viewBox === '0 0 48 48').length > 0;
        const toggle = lang === 'en' ? 'اردو' : 'EN';
        const toggleText = pressable(tree, translate(lang, 'a11y.switchLanguage'))[0].findAllByType(Text).map((n) => n.props.children);
        return start && inRow(translate(lang, 'a11y.settings')) && inRow(translate(lang, 'a11y.switchLanguage')) && inRow(translate(lang, 'a11y.sos')) && toggleText.includes(toggle);
      }),
    ).toEqual([]);
  });

  test('lets the language button grow with its label', () => {
    expect(
      each((tree) => {
        const s = flat(pressable(tree, translate(lang, 'a11y.switchLanguage'))[0].props.style);
        return s.minWidth === 44 && s.minHeight === 44 && s.width === undefined && s.height === undefined;
      }),
    ).toEqual([]);
  });

  test('fits the action row in 360 dp at font scale 1.0 and 2.0', () => {
    // Jest has no layout engine, so this sums the real style values and one ESTIMATE: the width of
    // the "SOS" label (3 characters at 0.7 em each). It cannot prove glyph widths, wrapping or
    // Nastaliq clipping. Those need a device. Icon and button boxes do not grow with font scale.
    const styles = makeStyles(themeFor('light', lang));
    const rowWidth = 360 - 2 * (flat(styles.appBar).paddingHorizontal as number);
    const misfits: string[] = [];
    for (const { name, title, sub } of screens(lang)) {
      const tree = render(lang, back, title, sub);
      const start = back
        ? (flat(styles.btnIcon).width as number)
        : (tree.root.findAll((n) => n.props.viewBox === '0 0 48 48')[0].props.width as number);
      const settings = flat(styles.btnIcon).width as number;
      const language = flat(styles.appBarLang).minWidth as number;
      const sos = pressable(tree, translate(lang, 'a11y.sos'))[0];
      const sosStyle = flat(sos.props.style);
      const sosIcon = sos.findAll((n) => isHost(n, 'Icon'))[0].props.size as number;
      const labelFont = flat(sos.findAllByType(Text)[0].props.style).fontSize as number;
      const gaps = 3 * (flat(styles.appBarActions).gap as number);
      for (const scale of [1.0, 2.0]) {
        const sosLabelEstimate = 3 * 0.7 * labelFont * scale;
        const total = start + settings + language + 2 * (sosStyle.paddingHorizontal as number) + sosIcon + (flat(styles.btnDanger).gap as number) + sosLabelEstimate + gaps;
        if (total > rowWidth) misfits.push(`${name} @${scale}: ${Math.round(total)} > ${rowWidth}`);
      }
    }
    expect(misfits).toEqual([]);
  });
});

describe('AppBar language toggle label', () => {
  test.each([
    ['en', 'اردو'],
    ['ur', 'EN'],
  ] as [Lang, string][])('in %s it reads %s', (lang, label) => {
    const tree = render(lang, false, 'CryoHealth');
    const texts = pressable(tree, translate(lang, 'a11y.switchLanguage'))[0].findAllByType(Text).map((n) => n.props.children);
    expect(texts).toEqual([label]);
  });
});

describe('AppBar in Urdu', () => {
  test('sets the title and subtitle in Nastaliq with room for its ascenders', () => {
    const bad: string[] = [];
    for (const { name, title, sub } of screens('ur')) {
      const tree = render('ur', false, title, sub);
      const band = hostView(titleOf(tree));
      for (const text of band.findAllByType(Text)) {
        const s = flat(text.props.style);
        const ok =
          s.fontFamily === 'NotoNastaliqUrdu' &&
          s.writingDirection === 'rtl' &&
          (s.lineHeight as number) >= 1.85 * (s.fontSize as number);
        if (!ok) bad.push(`${name}: ${String(text.props.children)}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
