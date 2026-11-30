import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { ThemeProvider } from '../../design/theme';
import { BareScreen } from '../chrome';

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => false }) }));
jest.mock('../../lib/sync', () => ({ runSync: jest.fn() }));
jest.mock('../../state/app', () => ({
  directionStyle: (rtl: boolean) => ({ direction: rtl ? 'rtl' : 'ltr' }),
  useApp: () => ({}),
}));

let mockBottomInset = 0;
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 24, bottom: mockBottomInset, left: 0, right: 0 }),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function render(): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(
      <ThemeProvider name="light">
        <BareScreen>
          <Text>content</Text>
        </BareScreen>
      </ThemeProvider>,
    );
  });
  return tree;
}

const rootStyle = (tree: ReactTestRenderer) => {
  const root = tree.toJSON() as unknown as { props: { style: Parameters<typeof StyleSheet.flatten>[0] } };
  return StyleSheet.flatten(root.props.style) as { paddingBottom?: number };
};

describe('BareScreen', () => {
  test('keeps its content above the Android navigation bar', () => {
    mockBottomInset = 48;
    expect(rootStyle(render()).paddingBottom).toBe(48);
  });

  test('adds nothing on a phone with no bottom inset', () => {
    mockBottomInset = 0;
    expect(rootStyle(render()).paddingBottom).toBe(0);
  });
});
