export const designTokens = {
  colors: {
    black: "#0B0B0B",
    white: "#FFFFFF",
    background: "#FAF9F7",
    border: "#E5E7EB",
    text: {
      primary: "#0B0B0B",
      secondary: "#6B7280",
    },
  },

  container: {
    maxWidth: "1280px",
    padding: {
      mobile: "20px",
      tablet: "24px",
      desktop: "32px",
    },
  },

  radius: {
    sm: "8px",
    md: "12px",
    lg: "16px",
    full: "9999px",
  },

  transition: {
    default: "200ms ease",
    slow: "300ms ease",
  },

  zIndex: {
    navbar: 100,
    dropdown: 200,
    modal: 300,
    toast: 400,
  },
} as const;