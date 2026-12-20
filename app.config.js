module.exports = {
  name: 'Daybook',
  slug: 'daybook-tracker',
  owner: 'shubham187',
  extra: { eas: { projectId: '944dbf7f-6c74-42b9-8e23-1ec94de2515b' } },
  version: '1.0.0',
  scheme: 'daybook',
  orientation: 'default',
  userInterfaceStyle: 'automatic',
  ios: { bundleIdentifier: 'app.daybook.tracker', supportsTablet: true },
  android: { package: 'app.daybook.tracker' },
  plugins: ['expo-router', 'expo-sqlite', 'expo-font', 'expo-document-picker'],
};
