module.exports = ({ config }) => {
  const baseUrl = process.env.PAGES_BASE_PATH?.replace(/\/$/, '');
  return baseUrl ? { ...config, experiments: { ...config.experiments, baseUrl } } : config;
};
