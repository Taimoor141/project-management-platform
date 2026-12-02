module.exports = ({ config }) => ({
  ...config,
  plugins: [
    ...(config.plugins ?? []),
    ...(process.env.APP_ENV === "production" ? [] : ["./plugins/with-development-cleartext"]),
  ],
});
