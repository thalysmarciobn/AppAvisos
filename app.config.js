// Extends app.json with secrets read from .env.local (loaded by the Expo CLI), so they never land in git.
module.exports = ({ config }) => ({
  ...config,
  extra: {
    ...config.extra,
    mongoPassword: process.env.MONGO_PASSWORD ?? '',
  },
});
