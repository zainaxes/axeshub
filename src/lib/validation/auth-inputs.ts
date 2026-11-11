export interface PasswordRuleStatus {
  id: "length" | "uppercase" | "number" | "special";
  label: string;
  met: boolean;
}

export function getPasswordRules(password: string): PasswordRuleStatus[] {
  return [
    { id: "length", label: "8+ characters", met: password.length >= 8 },
    { id: "uppercase", label: "1 uppercase letter", met: /[A-Z]/.test(password) },
    { id: "number", label: "1 number", met: /[0-9]/.test(password) },
    { id: "special", label: "1 special character", met: /[^A-Za-z0-9]/.test(password) },
  ];
}

export function isPasswordValid(password: string): boolean {
  return getPasswordRules(password).every((rule) => rule.met);
}

export function sanitizeDigitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

export function isDigitsOnlyPhone(value: string): boolean {
  return value === "" || /^[0-9]+$/.test(value);
}
