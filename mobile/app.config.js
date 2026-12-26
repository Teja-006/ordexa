const fs = require("fs");
const path = require("path");

module.exports = ({ config }) => {
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON
    ? process.env.GOOGLE_SERVICES_JSON
    : path.join(__dirname, "google-services.json");

  return {
    ...config,
    android: {
      ...config.android,
      googleServicesFile,
    },
  };
};