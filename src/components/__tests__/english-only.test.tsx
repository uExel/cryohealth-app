import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { ThemeName, ThemeProvider, themes } from '../../design/theme';
import { EnglishOnly, useContentStyles } from '../english-only';

jest.mock('../../state/app', () => ({
  directionStyle: (rtl: boolean) => ({ direction: rtl ? 'rtl' : 'ltr' }),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const Probe = () => {
  const s = useContentStyles();
  return <Text style={s.title1}>text</Text>;
};

function renderInUrduApp(ui: React.ReactElement, name: ThemeName = 'light'): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(
      <ThemeProvider name={name} lang="ur">
        {ui}
      </ThemeProvider>,
    );
  });
  return tree;
}

const titleStyle = (tree: ReactTestRenderer) => StyleSheet.flatten(tree.root.findByType(Text).props.style);

describe('useContentStyles', () => {
  test('an EnglishOnly screen draws its own text in the English type scale while the app is in Urdu', () => {
    const style = titleStyle(
      renderInUrduApp(
        <EnglishOnly>
          <Probe />
        </EnglishOnly>,
      ),
    );
    expect(style.fontFamily).toBe(themes.light.type.title1.fontFamily);
    expect(style.fontFamily).not.toBe('NotoNastaliqUrdu');
    expect(style.lineHeight).toBe(themes.light.type.title1.lineHeight);
  });

  test('a translated screen keeps the Urdu type scale', () => {
    expect(titleStyle(renderInUrduApp(<Probe />)).fontFamily).toBe('NotoNastaliqUrdu');
  });

  test('English-only text still follows the dark theme', () => {
    const style = titleStyle(
      renderInUrduApp(
        <EnglishOnly>
          <Probe />
        </EnglishOnly>,
        'dark',
      ),
    );
    expect(style.color).toBe(themes.dark.color.text);
  });
});
