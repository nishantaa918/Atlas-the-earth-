import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "org.atlasexplorer.app",
  appName: "ATLAS",
  webDir: "out",
  backgroundColor: "#050a18",
  server: { androidScheme: "https" },
  android: { allowMixedContent: false },
  plugins: {
    SplashScreen: { launchShowDuration: 1200, backgroundColor: "#050a18", showSpinner: false, androidScaleType: "CENTER_CROP" },
    StatusBar: { style: "DARK", backgroundColor: "#050a18" },
  },
};

export default config;
