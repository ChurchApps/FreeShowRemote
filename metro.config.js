const { getSentryExpoConfig } = require("@sentry/react-native/metro");

const path = require("path");
require("./scripts/sync-icons").syncIcons();

const config = getSentryExpoConfig(__dirname);

// Only bundle the Phosphor icons in src/theme/icons.ts (generated from the imports) instead of the package's whole icon set.
const upstreamResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === "phosphor-react-native") {
    return { type: "sourceFile", filePath: path.resolve(__dirname, "src/theme/icons.ts") };
  }
  return (upstreamResolveRequest || context.resolveRequest)(context, moduleName, platform);
};

// Expo leaves inlineRequires off; enabling it defers module evaluation (screens, socket.io, WebView, camera) until first use.
const baseGetTransformOptions = config.transformer.getTransformOptions;
config.transformer.getTransformOptions = async (...args) => {
  const options = baseGetTransformOptions ? await baseGetTransformOptions(...args) : {};
  return { ...options, transform: { ...options.transform, inlineRequires: true } };
};

module.exports = config;
