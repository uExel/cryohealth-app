import { criticalStatusBarStyle, splashStatusBarStyle, statusBarStyle } from "../system-bars";

describe("status bar icons", () => {
  test("follow the app theme: light icons on a dark app, dark icons on a light app", () => {
    expect(statusBarStyle(true)).toBe("light");
    expect(statusBarStyle(false)).toBe("dark");
  });

  test("on the critical screen they match its text: white in light, dark ink in dark", () => {
    expect(criticalStatusBarStyle(false)).toBe("light");
    expect(criticalStatusBarStyle(true)).toBe("dark");
  });

  test("the splash is dark blue in both themes, so its icons are always light", () => {
    expect(splashStatusBarStyle).toBe("light");
  });
});
