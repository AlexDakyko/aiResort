export const roles = ["patient", "superadmin", "accountant"];
export const viewports = ["mobile", "desktop"];
export const states = ["loaded", "loading", "empty", "error", "success"];

export const startScreens = {
  patient: "P-01",
  superadmin: "SA-01",
  accountant: "A-02",
};

export function roleForScreen(screen) {
  if (/^P-[0-9]{2}$/.test(screen)) return "patient";
  if (/^SA-[0-9]{2}$/.test(screen)) return "superadmin";
  if (/^A-[0-9]{2}$/.test(screen)) return "accountant";
  return null;
}

export function normalizeScreenState(state) {
  const role = roles.includes(state.role) ? state.role : "patient";
  const screenRole = roleForScreen(state.screen);
  const generalScreen = /^G-[0-9]{2}$/.test(state.screen);
  const screen = screenRole
    ? state.screen
    : generalScreen
      ? state.screen
      : (startScreens[role] ?? startScreens.patient);
  return {
    ...state,
    role: screenRole ?? role,
    screen,
  };
}
