export const demoCode = "482915";
export function checkCode(code: string) {
  switch (code.trim()) {
    case demoCode:
      return "valid";
    case "000000":
      return "expired";
    default:
      return "invalid";
  }
}
