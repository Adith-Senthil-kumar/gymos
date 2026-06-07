module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ['babel-preset-expo', { jsxImportSource: 'nativewind' }],
      // nativewind/babel also injects react-native-reanimated/plugin last,
      // so it must NOT be added again in `plugins` below.
      'nativewind/babel',
    ],
    plugins: [
      // Inline .sql migration files as strings (Drizzle + Expo SQLite).
      ['inline-import', { extensions: ['.sql'] }],
    ],
  };
};
