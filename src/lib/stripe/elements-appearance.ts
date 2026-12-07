/**
 * Stripe Elements appearance for dark Procurity UI.
 * Checkout Session is the live payment path today; use this if/when
 * Payment Element mounts in-app.
 */
export const stripeElementsAppearance = {
  theme: "night" as const,
  variables: {
    colorPrimary: "#FFFFFF",
    colorBackground: "#14171A",
    colorText: "#F2F4F5",
    colorTextSecondary: "#8B9096",
    colorDanger: "#fb923c",
    borderRadius: "12px",
    fontFamily: "Satoshi, ui-sans-serif, system-ui, sans-serif",
  },
  rules: {
    ".Input": {
      backgroundColor: "#1C2024",
      border: "1px solid #24282C",
      color: "#F2F4F5",
    },
    ".Label": {
      color: "#8B9096",
    },
  },
};
