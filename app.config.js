module.exports = ({ config }) => {
  const isDev = process.env.APP_VARIANT === "dev";

  return {
    ...config,

    name: isDev ? "VolumePlus DEV" : "VolumePlus",

    scheme: isDev
      ? "volumeplus-dev"
      : "volumeplus",

    android: {
      ...config.android,

      package: isDev
        ? "com.jcorreiacarvalho.volumeplus.dev"
        : "com.jcorreiacarvalho.volumeplus",
    },
  };
};